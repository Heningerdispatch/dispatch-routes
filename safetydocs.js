// Safety documents: the HSE manual, policies, procedures, SDS sheets. Office uploads them (Safety → Documents); crews read them on the HL crew app
// (📘 button), with a table of contents, search, and "read and sign" when the office asks for it.
// sdocs/{id} = { title, cat, fileId, parts, size, pages, ver, date, toc: [[page, title, section]], sign: 'none'|'all'|'crew', signAt, by, at }
// sdocsigs/{docId}_{ver}_{personId} = { docId, ver, pid, name, sig, at }
import { $, $$, esc, toast, errText, twoTap } from './common.js';
import { putFile, fileURL, delFile } from './filestore.js';

export const DOC_CATS = ['Company certificates', 'Safety manual', 'Policies', 'Safe operating procedures (SOPs)', 'Safe work practices (SWPs)', 'Hazard assessments', 'Emergency response', 'SDS sheets', 'Forms', 'Employee handbook', 'Job descriptions', 'HR forms (office only)', 'Other'];
const OFFICE_ONLY = c => /office only/i.test(c || '');
// The library: one PDF per SOP, SWP or SDS, so crews open the one they need instead of searching the manual.
export const LIB = [['Safe operating procedures (SOPs)', 'SOPs', '⚙️'], ['Safe work practices (SWPs)', 'SWPs', '🦺'], ['SDS sheets', 'SDS', '🧪']];
const LIBCATS = LIB.map(x => x[0]);
const byTitle = (a, b) => String(a.title).localeCompare(String(b.title), undefined, { numeric: true, sensitivity: 'base' });
// "SOP-0014_Operating a Skid Steer.pdf" → "SOP 0014 Operating a Skid Steer"
const titleOf = name => name.replace(/\.pdf$/i, '').replace(/[_]+/g, ' ').replace(/^(SOP|SWP|SDS)[\s.-]*(\d+)[\s.-]*/i, (m, a, n) => `${a.toUpperCase()} ${n} `).replace(/\s+-\s+/g, ' – ').replace(/\s+/g, ' ').trim();
const normPos = v => String(v || '').trim().toLowerCase().replace(/s$/, '');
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

const D = { list: [], sigs: [], ctx: null, meta: {} };
// Emergency contacts and useful links (meta/safety.contacts / .links). Starting values checked on the official sites, Dec 2026; edit them in the office.
export const DEFAULT_CONTACTS = [
  { name: 'Emergency: ambulance, fire, police', phone: '911', note: 'Call first if anyone is badly hurt' },
  { name: 'Heninger Operations', phone: '403-453-1466', note: 'Report every incident and near miss' },
  { name: 'Alberta OHS Contact Centre', phone: '1-866-415-8690', note: 'Serious injuries and incidents must be reported to OHS' },
  { name: 'WCB-Alberta', phone: '1-866-922-9221', note: 'Injury claims' },
  { name: 'Poison & Drug Information (PADIS)', phone: '1-800-332-1414', note: '24/7, chemical exposures' },
  { name: 'Health Link (nurse advice)', phone: '811', note: '' },
  { name: 'Utility Safety Partners (locates)', phone: '1-800-242-3447', note: 'Before any ground disturbance' }];
// The OHS Code itself (searchable, by part), on the Government of Alberta's OHS legislation site.
const OHS_CODE = 'https://search-ohs-laws.alberta.ca/legislation/occupational-health-and-safety-code/';
export const DEFAULT_LINKS = [
  { t: 'Alberta OHS Code', url: OHS_CODE },
  { t: 'Submit a locate request (Utility Safety Partners)', url: 'https://utilitysafety.ca/wheres-the-line/submit-a-locate-request/' }];
export const HSC_ROLES = ['Health & Safety Representative', 'Committee co-chair (workers)', 'Committee co-chair (employer)', 'Committee member (workers)', 'Committee member (employer)'];
// The crew app leaves out OHS / WCB reporting (the office does that) and keeps only the link to the OHS code.
const crewContact = c => !/\bOHS\b|WCB|hospital \/ clinic/i.test(c.name || '');
const crewLink = l => !/alberta\.ca\/(file-complaint|ohs-act)|wcb\.ab\.ca|OHS concern|report an injury/i.test((l.url || '') + ' ' + (l.t || ''));
const contactsOf = m => (m && m.contacts) || DEFAULT_CONTACTS, linksOf = m => ((m && m.links) || DEFAULT_LINKS).map(l => /^https:\/\/search-ohs-laws\.alberta\.ca\/?$/.test(l.url || '') ? { t: 'Alberta OHS Code', url: OHS_CODE } : l), hscOf = m => (m && m.hsc) || {};
export const hscRole = pid => hscOf(D.meta)[pid] ? hscOf(D.meta)[pid].role : '';
const telOf = ph => String(ph || '').replace(/[^0-9+]/g, '');
// Company certificates (COR, Safety Fitness Certificate…) expiring within 60 days or expired.
export const certsDue = () => D.list.filter(d => d.cat === 'Company certificates' && d.expires && d.expires <= new Date(Date.now() + 60 * 864e5).toISOString().slice(0, 10)).sort((a, b) => a.expires.localeCompare(b.expires));
const isImg = d => /^image\//.test(d.ftype || '');
const isCrew = p => !!p && (['crew', 'shop', 'mech'].includes(p.group) || (!p.group && p.role !== 'admin'));
const mustSign = (d, p) => !!p && p.active !== false && (!d.ctl || d.ctl.status !== 'retired') && !unpublished(d) && (d.sign === 'all' || (d.sign === 'crew' && isCrew(p)) || (d.sign === 'pick' && (d.pids || []).includes(p.id)) || (d.sign === 'pos' && !!d.pos && normPos(d.pos) === normPos(p.position)));
// Documents split out of the manual stay off the crew app until the office publishes them (Document control).
export const unpublished = d => !!d && !d.pub && ((d.hist || [])[0] || {}).act === 'split';
const canSee = (d, p) => !OFFICE_ONLY(d.cat) && !(d.ctl && d.ctl.status === 'retired') && !unpublished(d) && (d.cat !== 'Job descriptions' || !d.pos || (p && normPos(d.pos) === normPos(p.position)));
const signedBy = (d, pid) => D.sigs.find(s => s.docId === d.id && s.ver === (d.ver || 1) && s.pid === pid);
export const docTodo = (people) => D.list.filter(d => d.sign && d.sign !== 'none').flatMap(d => people.filter(p => mustSign(d, p) && !signedBy(d, p.id)).map(p => ({ d, p })));

/* ---------- Office ---------- */
export function initDocs(ctx) {
  D.ctx = ctx;
  ctx.unsubs.push(ctx.backend.watchList('sdocs', [], ds => { D.list = ds; if (['sdocs', 'sdash', 'sctl'].includes(ctx.tab())) ctx.draw(); }, () => {}));
  ctx.unsubs.push(ctx.backend.watch('meta/safety', m => { D.meta = m || {}; if (['sdocs', 'sdash', 'speople', 'jhsc'].includes(ctx.tab())) ctx.draw(); }, () => {}));
  ctx.unsubs.push(ctx.backend.watchList('sdocsigs', [], ss => { D.sigs = ss; if (['sdocs', 'sdash', 'sctl'].includes(ctx.tab())) ctx.draw(); }, () => {}));
}
export function docsTab(p) {
  const X = D.ctx, ppl = X.people().filter(x => x.active !== false);
  const byCat = DOC_CATS.filter(c => c !== 'Company certificates').map(c => [c, D.list.filter(d => (d.cat || 'Other') === c).sort(byTitle)]).filter(([, l]) => l.length);
  p.innerHTML = `<div class="card"><div class="row" style="justify-content:space-between;flex-wrap:wrap;gap:8px"><div><h2 style="margin:0">Safety documents</h2><p class="small muted" style="margin:2px 0 0">Everything here is on the HL crew app too (📘 button). Files are kept in the company database, so only people signed in to the apps can open them.</p></div>
      <div class="row" style="gap:6px;flex-wrap:wrap"><button class="btn primary" type="button" id="sdAdd">+ Add a document</button></div></div>
    <div class="card"><h3 style="margin-top:0">📚 Library: SOPs, SWPs and SDS sheets</h3><p class="small muted" style="margin-top:0">One PDF each, so crews open just the one they need. Pick many PDFs at once: the file name becomes the title (e.g. “SOP 0014 Operating a Skid Steer.pdf”). Uploading a file with the same name again replaces the old copy.</p>
      <div class="row" style="gap:6px;flex-wrap:wrap">${LIB.map(([c, l, ic], i) => `<label class="btn">${ic} + ${esc(l)} <span class="small muted">(${D.list.filter(d => d.cat === c).length})</span><input type="file" data-bulk="${i}" accept="application/pdf,.pdf,image/*" multiple hidden></label>`).join('')}</div>
      <input id="sdQ" placeholder="🔍 Find a document" value="${esc(D.q || '')}" style="margin-top:10px"></div>
    ${infoCards(X)}
    ${byCat.length ? byCat.map(([c, l]) => `<div class="card"><h3 style="margin-top:0">${esc(c)}</h3><div class="tscroll"><table class="t"><thead><tr><th>Document</th><th>Version</th><th>Read & sign</th><th></th></tr></thead><tbody>
      ${l.map(d => { const need = ppl.filter(x => mustSign(d, x)), done = need.filter(x => signedBy(d, x.id));
        return `<tr data-sdrow="${esc((d.title + ' ' + (d.cat || '')).toLowerCase())}"><td><button class="link" type="button" data-sdopen="${d.id}"><b>${esc(d.title)}</b></button><div class="small muted">${d.pages ? d.pages + ' pages · ' : ''}${d.size ? (d.size / 1048576).toFixed(1) + ' MB' : ''}${(d.toc || []).length ? ` · ${d.toc.length} sections` : ''}</div></td>
          <td>${d.date ? esc(dLong(d.date)) : ''}${d.ver > 1 ? ` <span class="small muted">(v${d.ver})</span>` : ''}</td>
          <td>${d.sign && d.sign !== 'none' ? `<span class="tag ${done.length === need.length ? 'green' : 'amber'}">${done.length} of ${need.length} signed</span> <span class="small muted">${d.sign === 'crew' ? 'crew' : d.sign === 'pick' ? 'picked people' : d.sign === 'pos' ? 'position: ' + esc(d.pos || '?') : 'everyone'}</span>` : '<span class="small muted">Not required</span>'}</td>
          <td style="white-space:nowrap"><button class="btn sm" type="button" data-sdopen="${d.id}">Open</button> <button class="btn sm" type="button" data-sdedit="${d.id}">Edit</button></td></tr>`; }).join('')}</tbody></table></div></div>`).join('')
      : '<div class="card"><p class="muted" style="margin:0">No documents yet. Add the HSE manual first: it’s split into sections automatically so crews can jump straight to, say, “SOP 0014 Operating a Skid Steer”.</p></div>'}
    ${(() => { const todo = docTodo(ppl); return todo.length ? `<div class="card"><h3 style="margin-top:0">Haven’t read and signed yet (${todo.length})</h3><p class="small muted" style="margin-top:0">They see “📘 Read and sign” at the top of their HL crew app until they do.</p><ul class="tclist">${todo.map(({ d, p }) => `<li><b>${esc(p.name)}</b>: ${esc(d.title)}${d.signAt ? ` <span class="small muted">· asked ${esc(dLong(new Date(d.signAt).toISOString().slice(0, 10)))}</span>` : ''}</li>`).join('')}</ul></div>` : ''; })()}`;
  $('#sdAdd', p).onclick = () => docForm(null);
  wireInfo(p, X);
  $$('[data-bulk]', p).forEach(el => el.onchange = e => bulkAdd(X, [...e.target.files], LIB[+el.dataset.bulk][0]));
  const q = $('#sdQ', p); q.oninput = () => { D.q = q.value; const w = D.q.toLowerCase().split(/\s+/).filter(Boolean);
    $$('[data-sdrow]', p).forEach(tr => { tr.hidden = !w.every(x => tr.dataset.sdrow.includes(x)); }); };
  if (D.q) q.oninput();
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
    <label class="f" for="sdF">${d ? 'Replace with a new version (optional)' : 'File: PDF, or a photo (e.g. a certificate)'}</label><input id="sdF" type="file" accept="application/pdf,.pdf,image/*">
    <label class="f" for="sdX">Expires (optional, e.g. a certificate)</label><input id="sdX" type="date" value="${esc((d && d.expires) || '')}">
    <label class="f" for="sdS">Read and sign</label><select id="sdS">${[['none', 'Not required'], ['all', 'Everyone must read and sign'], ['crew', 'Crew must read and sign'], ['pos', 'Only people in one position (job description)']].map(([v, l]) => `<option value="${v}" ${((d && d.sign) || 'none') === v ? 'selected' : ''}>${l}</option>`).join('')}</select>
    <div id="sdPosW" ${((d && d.sign) || '') === 'pos' || (d && d.cat === 'Job descriptions') ? '' : 'hidden'}><label class="f" for="sdPos">Position (as written on each person in People)</label><input id="sdPos" list="sdPosL" value="${esc((d && d.pos) || '')}" placeholder="e.g. Equipment Operator"><datalist id="sdPosL">${[...new Set(X.people().map(p => (p.position || '').trim()).filter(Boolean))].map(v => `<option value="${esc(v)}">`).join('')}</datalist>
      <p class="small muted" style="margin:2px 0 0">Job descriptions only show in the crew app for people with this position. “HR forms (office only)” never show in the crew app.</p></div>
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
          let pages = 0; if (!/^image\//.test(file.type)) try { const lib = await loadPdfjs(); const pdf = await lib.getDocument({ data: new Uint8Array(await file.arrayBuffer()) }).promise; pages = pdf.numPages; } catch (e) {}
          if (!toc.length && pages === 241 && /hse|safety/i.test(title + file.name)) toc = HSE_TOC;
          const r = await putFile(X.backend, fid, file, f => { pr.textContent = `Uploading… ${Math.round(f * 100)}%`; });
          if (d && d.fileId) delFile(X.backend, d.fileId, d.parts).catch(() => {});
          extra = { fileId: fid, parts: r.parts, size: r.size, pages, ftype: file.type || 'application/pdf', ver: d ? (d.ver || 1) + 1 : 1, signAt: Date.now() };
        }
        const sign = $('#sdS').value, data = { title, cat: $('#sdC').value, pos: ($('#sdPos').value || '').trim(), date: $('#sdD').value, expires: $('#sdX').value || null, sign, toc, ...extra, upd: Date.now(), updBy: X.me(), ...(d ? {} : { by: X.me(), at: Date.now() }) };
        if (d && sign !== 'none' && (d.sign || 'none') === 'none') data.signAt = Date.now();
        await X.backend.set('sdocs/' + ((d && d.id) || X.backend.newId('sdocs')), data, { merge: true }); dd.close(); toast(file ? `Saved${toc.length ? ` with ${toc.length} sections` : ''}` : 'Saved');
      } catch (e) { toast(errText(e), 'bad'); btns.forEach(b => b.disabled = false); }
    } }]);
  { const tg = () => { $('#sdPosW').hidden = !($('#sdS').value === 'pos' || $('#sdC').value === 'Job descriptions'); }; $('#sdS').onchange = tg; $('#sdC').onchange = tg; }
  if (d === null && docForm.preset) { const ps = docForm.preset; docForm.preset = null; $('#sdT').value = ps.title; $('#sdC').value = ps.cat; }
  $('#sdF').onchange = e => { file = e.target.files[0] || null; if (file && !$('#sdT').value.trim()) $('#sdT').value = file.name.replace(/\.pdf$/i, '').replace(/[_-]+/g, ' '); };
}

/* ---------- PDF viewer (office and crew) ---------- */
let pdfjsP = null;
export function loadPdfjs() {
  if (!pdfjsP) pdfjsP = new Promise((res, rej) => { if (window.pdfjsLib) return res(window.pdfjsLib); const s = document.createElement('script'); s.src = 'https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.min.js';
    s.onload = () => { window.pdfjsLib.GlobalWorkerOptions.workerSrc = 'https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.worker.min.js'; res(window.pdfjsLib); }; s.onerror = () => { pdfjsP = null; rej(new Error('Couldn’t load the document viewer. Check the connection.')); }; document.head.appendChild(s); });
  return pdfjsP;
}
export async function openViewer(be, d, { page = 1, onSign = null, signLabel = '' } = {}) {
  if (!d) return;
  if (isImg(d)) {   // a photo (e.g. a certificate): show it full screen
    const ov = document.createElement('div'); ov.className = 'pdfv'; ov.innerHTML = `<div class="pdfvh"><button class="btn sm" type="button" data-x>‹ Close</button><b class="pdfvt">${esc(d.title)}</b></div><div class="pdfvp"><p class="muted">Opening…</p></div>${onSign ? '<div class="pdfvf"><button class="btn primary" type="button" data-s>✍️ I’ve read it: sign</button></div>' : ''}`;
    document.body.appendChild(ov); document.body.style.overflow = 'hidden'; const close = () => { ov.remove(); document.body.style.overflow = ''; };
    $('[data-x]', ov).onclick = close; const sb = $('[data-s]', ov); if (sb) sb.onclick = () => onSign(close);
    try { const u = await fileURL(be, d.fileId); $('.pdfvp', ov).innerHTML = `<img src="${u}" alt="${esc(d.title)}" style="max-width:100%;background:#fff">`; } catch (e) { $('.pdfvp', ov).innerHTML = `<p class="muted">Couldn’t open it: ${esc(errText(e))}</p>`; }
    return;
  }
  const ov = document.createElement('div'); ov.className = 'pdfv'; ov.setAttribute('role', 'dialog'); ov.setAttribute('aria-label', d.title);
  ov.innerHTML = `<div class="pdfvh"><button class="btn sm" type="button" data-pv="close">‹ Close</button><b class="pdfvt">${esc(d.title)}</b>
      <button class="btn sm" type="button" data-pv="toc">☰ Contents</button><span class="small pdfvn"></span><button class="btn sm" type="button" data-pv="out" aria-label="Smaller">−</button><button class="btn sm" type="button" data-pv="in" aria-label="Bigger">+</button></div>
    <div class="pdfvb"><aside class="pdfvs" hidden><input class="pdfvq" placeholder="Search the document" aria-label="Search the document"><div class="pdfvl"></div></aside><div class="pdfvp"><p class="muted pdfvmsg" style="padding:20px">Opening…</p></div></div>
    ${onSign ? `<div class="pdfvf"><span class="small">When you’ve read it:</span><button class="btn primary" type="button" data-pv="sign">${esc(signLabel || '✍️ I’ve read and understand it: sign')}</button></div>` : ''}`;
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
    pdf = await lib.getDocument({ url }).promise;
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
  const u3 = ctx.backend.watch('meta/safety', m => { C.meta = m || {}; paint(); }, () => {});
  const u2 = ctx.backend.watchList('sdocsigs', [['pid', '==', ctx.me()]], ss => { C.mine = Object.fromEntries(ss.map(s => [s.docId + '_' + s.ver, s])); paint(); }, () => {});
  function paint() {
    if (!host) return; const me = ctx.people().find(p => p.id === ctx.me());
    const todo = C.list.filter(d => mustSign(d, me) && !C.mine[d.id + '_' + (d.ver || 1)]), R = crewReading();
    host.innerHTML = (R && !R.signed ? `<div class="wrap"><button type="button" class="banner info signask" id="rdGo">📖 <b>Safety manual reading</b> <span class="small">${R.done} of ${R.docs.length} read${R.done === R.docs.length ? ': sign to finish' : ''}</span></button></div>` : '') + (todo.length ? `<div class="wrap">${todo.map(d => { const late = d.signAt && Date.now() - d.signAt > 7 * 864e5; return `<button type="button" class="banner ${late ? 'bad' : 'info'} signask" data-dsign="${d.id}">📘 <b>${late ? 'Overdue: read and sign' : 'Read and sign'}</b> ${esc(d.title)} <span class="small">Tap to open ›</span></button>`; }).join('')}</div>` : '');
    $$('[data-dsign]', host).forEach(b => b.onclick = () => crewRead(C.list.find(d => d.id === b.dataset.dsign), true));
    const rg = $('#rdGo', host); if (rg) rg.onclick = readingView;
  }
  C.paint = paint;
  return () => { u1(); u2(); u3(); if (host) host.innerHTML = ''; if (btn) btn.hidden = true; };
}
/* ---------- Safety manual reading (onboarding): a list of documents, one "I've read and understand this" for each (only possible
   from inside the document), then one signature for the lot. A document revised later comes back by itself (new version).
   meta/safety.readAsk = { pid: { at, by, list: [docIds] } }   acks: sdocsigs/{docId}_{ver}_{pid} { kind: 'ack' }   end: sdocsigs/reading_{at}_{pid} ---------- */
function readingFor(meta, docs, sigs, pid) {
  const ask = ((meta || {}).readAsk || {})[pid]; if (!ask) return null;
  const ds = (ask.list || []).map(id => docs.find(d => d.id === id)).filter(d => d && !(d.ctl && d.ctl.status === 'retired'));
  const has = (d) => sigs.some(s => s.pid === pid && s.docId === d.id && s.ver === (d.ver || 1));
  const fin = sigs.find(s => s.pid === pid && s.docId === 'reading' && s.ver === ask.at);
  const done = ds.filter(has).length; return { ask, docs: ds, has, done, signed: fin && done === ds.length ? fin : null, finAt: fin ? fin.at : null };
}
export const readingOf = pid => readingFor(D.meta, D.list, D.sigs, pid);
const crewReading = () => C.ctx ? readingFor(C.meta, C.list, Object.values(C.mine || {}).map(s => ({ ...s })), C.ctx.me()) : null;
export const crewDocsAll = () => (C.list && C.list.length ? C.list : D.list);
async function ackDoc(d) {
  const ctx = C.ctx, me = ctx.people().find(p => p.id === ctx.me()) || {}, ver = d.ver || 1;
  await ctx.backend.set(`sdocsigs/${d.id}_${ver}_${ctx.me()}`, { docId: d.id, ver, pid: ctx.me(), name: me.name || '', kind: 'ack', at: Date.now() });
  C.mine = { ...(C.mine || {}), [d.id + '_' + ver]: { docId: d.id, ver, pid: ctx.me(), at: Date.now(), kind: 'ack' } };
}
function readingView() {
  const ctx = C.ctx, me = ctx.people().find(p => p.id === ctx.me()) || {};
  const ov = document.createElement('div'); ov.className = 'pdfv';
  const paintR = () => { const R = crewReading(); if (!R) { ov.remove(); return; } const pct = R.docs.length ? Math.round(R.done / R.docs.length * 100) : 100;
    const byCat = [...new Set(R.docs.map(d => d.cat || 'Other'))].map(c => [c, R.docs.filter(d => (d.cat || 'Other') === c)]);
    ov.innerHTML = `<div class="pdfvh"><button class="btn sm" type="button" data-x>‹ Back</button><b class="pdfvt">📖 Safety manual reading</b></div><div class="wrap" style="overflow:auto;flex:1;padding-bottom:30px">
      <div class="card" style="margin-top:12px"><b>${R.done} of ${R.docs.length} read</b> · ${pct}%<div class="ccbar" style="width:100%"><span style="width:${pct}%"></span></div>
        <p class="small muted" style="margin:6px 0 0">Open each one and read it. At the bottom, tap <b>“I’ve read and understand this”</b>. When they’re all done, sign once to finish. Ask your supervisor or the H&S rep about anything that isn’t clear.</p></div>
      ${R.done === R.docs.length && !R.signed ? '<button type="button" class="btn primary full" data-rsign style="margin:10px 0">✍️ Sign: I have read and understood all of these</button>' : ''}
      ${R.signed ? `<div class="banner ok" style="margin:10px 0">✓ All read and signed ${esc(new Date(R.signed.at).toLocaleDateString('en-CA', { month: 'short', day: 'numeric', year: 'numeric' }))}.</div>` : ''}
      ${byCat.map(([c, l]) => `<h3 style="margin:14px 0 6px">${esc(c)}</h3>${l.map(d => `<button type="button" class="btn full libdoc" data-ropen="${d.id}" style="justify-content:space-between"><span>${R.has(d) ? '✅' : '⬜'} ${esc(d.title)}</span><small>${R.has(d) ? 'read' : 'open ›'}</small></button>`).join('')}`).join('')}</div>`; };
  paintR(); document.body.appendChild(ov); document.body.style.overflow = 'hidden';
  ov.addEventListener('click', e => {
    if (e.target.closest('[data-x]')) { ov.remove(); document.body.style.overflow = ''; if (C.paint) C.paint(); return; }
    const o = e.target.closest('[data-ropen]'); if (o) { const d = C.list.find(x => x.id === o.dataset.ropen), R = crewReading();
      openViewer(ctx.backend, d, { onSign: R && !R.has(d) ? async closeV => { try { await ackDoc(d); toast('✓ Marked as read'); closeV && closeV(); paintR(); } catch (er) { toast(errText(er), 'bad'); } } : null, signLabel: '✓ I’ve read and understand this' }); }
    if (e.target.closest('[data-rsign]') && !document.querySelector('.pdfv.sig')) { const R = crewReading(); signPad({ id: 'reading', ver: R.ask.at, title: 'Safety manual reading: all ' + R.docs.length + ' documents' }, me, () => { setTimeout(paintR, 300); });
      const sg = [...document.querySelectorAll('.pdfv.sig')].pop(); if (sg) sg.style.zIndex = 10002; }   // above this list
  });
}
function crewDocList() {
  const meP = C.ctx.people().find(p => p.id === C.ctx.me());
  // Crews don't get the paper forms (the only form they fill out is the FLHA, in the app).
  const byCat = DOC_CATS.filter(c => !/forms/i.test(c) && !LIBCATS.includes(c)).map(c => [c, C.list.filter(d => (d.cat || 'Other') === c && canSee(d, meP)).sort(byTitle)]).filter(([, l]) => l.length);
  const lib = C.list.filter(d => LIBCATS.includes(d.cat) && canSee(d, meP)).sort(byTitle);
  const ov = document.createElement('div'); ov.className = 'pdfv';
  const m = C.meta || {}, hsc = Object.entries(hscOf(m)).map(([pid, v]) => ({ p: C.ctx.people().find(x => x.id === pid), ...v })).filter(x => x.p);
  ov.innerHTML = `<div class="pdfvh"><button class="btn sm" type="button" data-x>‹ Back</button><b class="pdfvt">📘 Safety</b></div><div class="wrap" style="overflow:auto;flex:1;padding-bottom:30px">
    ${(R => R ? `<button type="button" class="btn full" data-rlist style="margin-top:12px;display:block;text-align:center">📖 My safety manual reading <span class="small">${R.done} of ${R.docs.length}${R.signed ? ' · signed ✓' : ''}</span></button>` : '')(crewReading())}
    ${C.ctx.flha ? '<button type="button" class="btn primary full" data-soloflha style="margin-top:12px;display:block;text-align:center">📋 Fill out an FLHA<div class="small" style="font-weight:400">for work that isn’t on your route</div></button>' : ''}
    ${lib.length ? `<h3 style="margin:16px 0 6px">📚 SOPs, SWPs & SDS</h3><input id="cdS" type="search" placeholder="🔍 Search (e.g. skid steer, diesel, lifting)" autocomplete="off">
      <div class="libcats">${LIB.map(([c, l, ic]) => { const n = lib.filter(d => d.cat === c).length; return n ? `<button type="button" class="libcat" data-lib="${esc(c)}"><span>${ic}</span><b>${esc(l)}</b><small>${n}</small></button>` : ''; }).join('')}</div><div id="cdLib"></div>` : ''}
    <h3 style="margin:14px 0 6px">🚨 Emergency contacts</h3><div class="ecl">${contactsOf(m).filter(c => c.phone && crewContact(c)).map(c => `<a class="ec" href="tel:${esc(telOf(c.phone))}"><b>${esc(c.name)}</b><span>${esc(c.phone)}</span>${c.note ? `<small>${esc(c.note)}</small>` : ''}</a>`).join('')}</div>
    ${hsc.length ? `<h3 style="margin:16px 0 6px">👷 Health & Safety ${hsc.some(x => /Committee/.test(x.role)) ? 'Committee' : 'Representative'}</h3><div class="ecl">${hsc.map(x => `<${x.p.phone ? `a href="tel:${esc(telOf(x.p.phone))}"` : 'div'} class="ec"><b>${esc(x.p.name)}</b><span>${esc(x.p.phone || '')}</span><small>${esc(x.role)}</small></${x.p.phone ? 'a' : 'div'}>`).join('')}</div>` : ''}
    <h3 style="margin:16px 0 6px">🔗 Links</h3>${linksOf(m).filter(crewLink).map(l => `<a class="btn full" style="justify-content:flex-start;text-align:left;margin:4px 0" href="${esc(l.url)}" target="_blank" rel="noopener">${esc(l.t)} ↗</a>`).join('')}
    ${byCat.length || lib.length ? '' : '<p class="muted" style="margin:14px 0">The office hasn’t put the safety manual, SOPs or SDS sheets in the app yet.</p>'}${byCat.length ? byCat.map(([c, l]) => `<h3 style="margin:14px 0 6px">${esc(c)}</h3>${l.map(d => `<button type="button" class="btn full" style="justify-content:flex-start;text-align:left;margin:4px 0" data-dopen="${d.id}">${esc(d.title)}${C.mine[d.id + '_' + (d.ver || 1)] ? ' <span class="tag green">signed</span>' : ''}</button>`).join('')}`).join('') : '<p class="muted" style="margin-top:20px">No documents yet.</p>'}
    ${(() => { const m = C.list.find(d => (d.toc || []).length); return m ? `<h3 style="margin:18px 0 6px">Quick links: ${esc(m.title)}</h3><input id="cdQ" placeholder="Find a policy, SOP or SWP (e.g. skid steer)" style="margin-bottom:6px"><div id="cdL">${quick(m, '')}</div>` : ''; })()}</div>`;
  document.body.appendChild(ov); document.body.style.overflow = 'hidden';
  const close = () => { ov.remove(); document.body.style.overflow = ''; };
  ov.addEventListener('click', e => { if (e.target.closest('[data-x]')) close(); if (e.target.closest('[data-soloflha]')) { close(); return C.ctx.flha(); } if (e.target.closest('[data-rlist]')) { close(); return readingView(); } const o = e.target.closest('[data-dopen]'); if (o) crewRead(C.list.find(d => d.id === o.dataset.dopen), false, +(o.dataset.pg || 1)); });
  // Library: tap SOPs / SWPs / SDS for the list, or search across all three.
  let libCat = '';
  const libRow = d => `<button type="button" class="btn full libdoc" data-dopen="${d.id}"><span>${esc(d.title)}</span>${C.mine[d.id + '_' + (d.ver || 1)] ? ' <span class="tag green">signed</span>' : ''}<small>${esc((LIB.find(x => x[0] === d.cat) || [, ''])[1])}</small></button>`;
  const libPaint = () => { const box = $('#cdLib', ov); if (!box) return; const w = ($('#cdS', ov).value || '').toLowerCase().split(/\s+/).filter(Boolean);
    const list = w.length ? lib.filter(d => w.every(x => (d.title + ' ' + d.cat).toLowerCase().includes(x))) : libCat ? lib.filter(d => d.cat === libCat) : [];
    $$('[data-lib]', ov).forEach(b => b.classList.toggle('on', !w.length && b.dataset.lib === libCat));
    box.innerHTML = list.length ? list.slice(0, 150).map(libRow).join('') : w.length ? '<p class="small muted">Nothing matches. Try one word.</p>' : ''; };
  $$('[data-lib]', ov).forEach(b => b.onclick = () => { libCat = libCat === b.dataset.lib ? '' : b.dataset.lib; $('#cdS', ov).value = ''; libPaint(); });
  const ls = $('#cdS', ov); if (ls) ls.oninput = libPaint;
  const qi = $('#cdQ', ov); if (qi) qi.oninput = () => { const m = C.list.find(d => (d.toc || []).length); $('#cdL', ov).innerHTML = quick(m, qi.value.trim().toLowerCase()); };
}
const quick = (m, s) => (m.toc || []).filter(([, , sec]) => sec !== S10).filter(([, t, sec]) => s ? (t + ' ' + sec).toLowerCase().includes(s) : /^(SOP|SWP) \d/.test(t) === false && !/list$/.test(t)).slice(0, s ? 40 : 14)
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

/* ---------- Office: certificates, emergency contacts, links, H&S committee (Safety → Documents) ---------- */
function infoCards(X) {
  const m = D.meta || {}, certs = D.list.filter(d => d.cat === 'Company certificates').sort((a, b) => a.title.localeCompare(b.title)), today = DAYK();
  const has = re => certs.some(d => re.test(d.title)), hsc = Object.entries(hscOf(m)).map(([pid, v]) => ({ pid, p: X.people().find(x => x.id === pid), ...v })).filter(x => x.p);
  return `<div class="card"><div class="row" style="justify-content:space-between;flex-wrap:wrap;gap:6px"><h3 style="margin:0">🏅 Company certificates</h3><div class="row" style="gap:6px">${has(/COR/i) ? '' : '<button class="btn sm" type="button" data-cert="Certificate of Recognition (COR)">+ COR certificate</button>'}${has(/fitness/i) ? '' : '<button class="btn sm" type="button" data-cert="Safety Fitness Certificate">+ Safety Fitness Certificate</button>'}<button class="btn sm" type="button" data-cert="">+ Other</button></div></div>
      ${certs.length ? `<ul class="tclist">${certs.map(d => `<li><button class="link" type="button" data-sdopen="${d.id}"><b>${esc(d.title)}</b></button> ${d.expires ? `<span class="tag ${d.expires < today ? 'red' : d.expires <= new Date(Date.now() + 60 * 864e5).toISOString().slice(0, 10) ? 'amber' : 'green'}">${d.expires < today ? 'expired' : 'expires'} ${esc(dLong(d.expires))}</span>` : ''} <button class="link small" type="button" data-sdedit="${d.id}">Edit</button></li>`).join('')}</ul>` : '<p class="small muted" style="margin:6px 0 0">Upload a PDF or take a photo of each certificate. Add the expiry date to get a reminder on the Safety dashboard 60 days ahead.</p>'}</div>
    <div class="card"><div class="row" style="justify-content:space-between;flex-wrap:wrap;gap:6px"><h3 style="margin:0">🚨 Emergency contacts</h3><button class="btn sm" type="button" id="ecEdit">Edit</button></div>
      <p class="small muted" style="margin:2px 0 6px">On the crew app under 📘, tap to call.</p><div class="ecl">${contactsOf(m).map(c => `<div class="ec"><b>${esc(c.name)}</b><span>${esc(c.phone || '—')}</span>${c.note ? `<small>${esc(c.note)}</small>` : ''}</div>`).join('')}</div></div>
    <div class="card"><div class="row" style="justify-content:space-between;flex-wrap:wrap;gap:6px"><h3 style="margin:0">🔗 Links (OH&S Act and more)</h3><button class="btn sm" type="button" id="lkEdit">Edit</button></div>
      <ul class="tclist">${linksOf(m).map(l => `<li><a href="${esc(l.url)}" target="_blank" rel="noopener">${esc(l.t)} ↗</a></li>`).join('')}</ul></div>
    <div class="card"><div class="row" style="justify-content:space-between;flex-wrap:wrap;gap:6px"><h3 style="margin:0">👷 Health & Safety Committee / Representative</h3><button class="btn sm" type="button" id="hsAdd">+ Add a person</button></div>
      ${hsc.length ? `<ul class="tclist">${hsc.sort((a, b) => HSC_ROLES.indexOf(a.role) - HSC_ROLES.indexOf(b.role)).map(x => `<li><b>${esc(x.p.name)}</b> · ${esc(x.role)}${x.since ? ` <span class="small muted">since ${esc(dLong(x.since))}</span>` : ''} <button class="link small" type="button" data-hsx="${x.pid}">Remove</button></li>`).join('')}</ul>` : '<p class="small muted" style="margin:6px 0 0">Nobody named yet. They show on the crew app under 📘 and on their employee profile.</p>'}</div>`;
}
function wireInfo(p, X) {
  $$('[data-cert]', p).forEach(b => b.onclick = () => { docForm.preset = { title: b.dataset.cert, cat: 'Company certificates' }; docForm(null); });
  const saveMeta = async (data, msg) => { try { await X.backend.set('meta/safety', data, { merge: true }); toast(msg || 'Saved'); } catch (e) { toast(errText(e), 'bad'); } };
  $('#ecEdit', p).onclick = () => listEditor('Emergency contacts', contactsOf(D.meta), [['name', 'Who'], ['phone', 'Phone'], ['note', 'Note']], list => saveMeta({ contacts: list }), DEFAULT_CONTACTS);
  $('#lkEdit', p).onclick = () => listEditor('Links', linksOf(D.meta), [['t', 'Name'], ['url', 'Web address']], list => saveMeta({ links: list.map(l => ({ ...l, url: /^https?:\/\//.test(l.url) ? l.url : 'https://' + l.url })) }), DEFAULT_LINKS);
  $('#hsAdd', p).onclick = () => { const cur = hscOf(D.meta), ppl = X.people().filter(x => x.active !== false && !cur[x.id]).sort((a, b) => a.name.localeCompare(b.name));
    X.dialog('Health & Safety Committee / Representative', `<label class="f" for="hsP">Employee</label><select id="hsP">${ppl.map(x => `<option value="${x.id}">${esc(x.name)}</option>`).join('')}</select>
      <label class="f" for="hsR">Role</label><select id="hsR">${HSC_ROLES.map(r => `<option>${esc(r)}</option>`).join('')}</select><label class="f" for="hsS">Since</label><input type="date" id="hsS" value="${DAYK()}">`,
      [{ label: 'Cancel' }, { label: 'Add', cls: 'primary', run: async dd => { const pid = $('#hsP').value; if (!pid) return; await saveMeta({ hsc: { ...cur, [pid]: { role: $('#hsR').value, since: $('#hsS').value } } }, 'Added'); dd.close(); } }]); };
  $$('[data-hsx]', p).forEach(b => twoTap(b, 'Tap again to remove', () => { const cur = { ...hscOf(D.meta) }; delete cur[b.dataset.hsx]; saveMeta({ hsc: cur }, 'Removed'); }));
}
// Small editable list (rows of text fields) in a dialog.
function listEditor(title, list, cols, save, defaults) {
  const X = D.ctx; let rows = list.map(r => ({ ...r }));
  const paint = d => { const b = $('#leB', d); b.innerHTML = rows.map((r, i) => `<div class="lerow">${cols.map(([k, l]) => `<input data-le="${i}|${k}" placeholder="${esc(l)}" value="${esc(r[k] || '')}" aria-label="${esc(l)}">`).join('')}<button class="link small" type="button" data-lex="${i}" aria-label="Remove">✕</button></div>`).join('');
    $$('[data-le]', b).forEach(x => x.oninput = () => { const [i, k] = x.dataset.le.split('|'); rows[+i][k] = x.value; });
    $$('[data-lex]', b).forEach(x => x.onclick = () => { rows.splice(+x.dataset.lex, 1); paint(d); }); };
  const d = X.dialog(title, `<div id="leB"></div><div class="row" style="gap:8px;margin-top:8px"><button class="btn sm" type="button" id="leAdd">+ Add</button><button class="link small" type="button" id="leDef">Put back the starting list</button></div>`,
    [{ label: 'Cancel' }, { label: 'Save', cls: 'primary', run: async dd => { await save(rows.filter(r => cols.some(([k]) => (r[k] || '').trim())).map(r => Object.fromEntries(cols.map(([k]) => [k, (r[k] || '').trim()])))); dd.close(); } }]);
  $('#leAdd', d).onclick = () => { rows.push({}); paint(d); }; $('#leDef', d).onclick = () => { rows = defaults.map(r => ({ ...r })); paint(d); };
  paint(d);
}
// Many SDS sheets at once: each PDF becomes its own document (title from the file name), under SDS sheets.
async function bulkAdd(X, files, cat) {
  if (!files.length) return; let n = 0, added = 0, upd = 0; const short = (LIB.find(x => x[0] === cat) || [, 'document'])[1];
  for (const f of files) { toast(`Uploading ${short} ${++n} of ${files.length}…`);
    try { const title = titleOf(f.name), old = D.list.find(d => d.cat === cat && String(d.title).toLowerCase() === title.toLowerCase());
      const fid = X.backend.newId('sfiles'), r = await putFile(X.backend, fid, f);
      const data = { fileId: fid, parts: r.parts, size: r.size, pages: 0, ftype: f.type || 'application/pdf', date: DAYK(), at: Date.now(), by: X.me() };
      if (old) { await X.backend.update('sdocs/' + old.id, { ...data, ver: (old.ver || 1) + 1 }); if (old.fileId) delFile(X.backend, old.fileId, old.parts).catch(() => {}); upd++; }
      else { await X.backend.set('sdocs/' + X.backend.newId('sdocs'), { title, cat, sign: 'none', toc: [], ...data }); added++; }
    } catch (e) { toast(`${f.name}: ${errText(e)}`, 'bad'); } }
  toast(`${short}: ${added} added${upd ? `, ${upd} replaced` : ''}`);
}

/* ---------- For the COR audit binder ---------- */
export const auditDocs = () => ({ list: D.list, sigs: D.sigs, hsc: hscOf(D.meta), contacts: contactsOf(D.meta), links: linksOf(D.meta) });
export const manualDoc = () => D.list.find(d => d.cat === 'Safety manual' && /hse|manual/i.test(d.title || '')) || D.list.find(d => d.cat === 'Safety manual');
// For Document control (safetyctl.js).
export const docsAll = () => D.list, sigsAll = () => D.sigs, safetyMeta = () => D.meta || {};
export const openDoc = (d, page) => openViewer(D.ctx.backend, d, { page: page || 1 });
