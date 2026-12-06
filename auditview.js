// What an external COR auditor sees after signing in on the office page: a read-only copy of the audit binder (audpack/main),
// the documents and files attached to it, and copies of the attached safety forms (audforms/*). Nothing else in the app.
import { $, $$, esc, toast, errText } from './common.js';
import { openViewer } from './safetydocs.js';
import { header, printDoc } from './printkit.js';

const METH = { D: 'Documentation', I: 'Interview', O: 'Observation' };
const dLong = k => k ? new Date(k + 'T12:00').toLocaleDateString('en-CA', { month: 'short', day: 'numeric', year: 'numeric' }) : '';
const V = { pk: null, open: {}, s: '' };

export async function startAuditor(app, backend, ident) {
  if (!ident.active || !(ident.until > Date.now())) {
    app.innerHTML = `<div class="card" style="margin-top:20px"><h2>Your audit access has ended</h2><p>Access to the Heninger Landscaping COR audit binder ${ident.active ? 'ended on ' + esc(new Date(ident.until || 0).toLocaleDateString('en-CA', { dateStyle: 'medium' })) : 'has been turned off'}. Contact the office (403-453-1466) if you still need it.</p></div>`;
    return;
  }
  document.querySelectorAll('nav, #tabs, .modbar').forEach(n => n.remove());
  app.innerHTML = '<div class="card"><p class="muted">Loading the audit binder…</p></div>';
  try { V.pk = await backend.get('audpack/main'); } catch (e) { app.innerHTML = `<div class="card"><p>Couldn’t load the audit binder: ${esc(errText(e))}</p></div>`; return; }
  if (!V.pk) { app.innerHTML = '<div class="card"><h2>The audit binder isn’t ready yet</h2><p>The office hasn’t shared it yet. Please check back later.</p></div>'; return; }
  V.be = backend; V.ident = ident; V.app = app; draw();
}
function dlg(title, body) {
  const d = $('#dlg'); $('#dlgH').textContent = title; $('#dlgB').innerHTML = body; const f = $('#dlgF'); f.innerHTML = '';
  const b = document.createElement('button'); b.type = 'button'; b.className = 'btn'; b.textContent = 'Close'; b.onclick = () => d.close(); f.appendChild(b);
  if (!d.open) d.showModal(); return d;
}
function itemHTML(it, qi, ii) {
  if (it.k === 'text') return `<li class="pre">${esc(it.txt)}</li>`;
  if (it.k === 'link') return `<li><a href="${esc(it.url)}" target="_blank" rel="noopener">${esc(it.txt)}</a></li>`;
  return `<li><button class="link" type="button" data-avi="${qi}|${ii}">${esc(it.txt)}</button></li>`;
}
function draw() {
  const pk = V.pk, app = V.app, s = V.s.toLowerCase();
  const qs = pk.qs.map((q, i) => ({ ...q, i })).filter(q => !s || (q.n + ' ' + q.q + ' ' + q.items.map(x => x.txt).join(' ')).toLowerCase().includes(s));
  app.innerHTML = `<div class="card"><div class="row" style="justify-content:space-between;flex-wrap:wrap;gap:8px"><div><h2 style="margin:0">COR audit binder: ${esc(pk.co.name)}</h2>
      <p class="small muted" style="margin:2px 0 0">ACSA 2023 audit instrument · ${pk.type === 'maint' ? 'maintenance year' : 'certification audit'} · records from ${esc(dLong(pk.from))} to ${esc(dLong(pk.to))} · updated ${esc(new Date(pk.at).toLocaleDateString('en-CA', { dateStyle: 'medium' }))}</p>
      <p class="small muted" style="margin:2px 0 0">Read-only access for ${esc(V.ident.name || V.ident.email || '')} until ${esc(new Date(V.ident.until).toLocaleDateString('en-CA', { dateStyle: 'medium' }))}. Tap an item to open the document, file or record.</p></div>
      <div class="row" style="gap:6px"><button class="btn sm" type="button" id="avPrint">🖨 Print binder</button></div></div>
    <input type="search" id="avS" placeholder="Search questions and evidence" value="${esc(V.s)}" style="margin-top:8px"></div>
  ${pk.elements.map((n, ei) => { const eq = qs.filter(q => q.el === ei + 1); if (!eq.length) return ''; const op = V.open[ei] || s;
    return `<div class="card"><button type="button" class="auhead" data-avel="${ei}"><b>${ei + 1}. ${esc(n)}</b><span class="small muted">${eq.filter(q => q.n).length} questions</span><span>${op ? '▾' : '▸'}</span></button>
      ${op ? `<div class="auqs">${eq.map(q => `<div class="auq"><div class="auqh" style="cursor:default"><b>${q.n || '＋'}</b><span>${esc(q.q)}${q.na ? ' <span class="tag blue">N/A</span>' : ''}</span><span class="auqm">${q.m ? `<span class="tag grey">${METH[q.m]}</span> <span class="small muted">${q.pts} pts</span>` : ''}</span></div>
        <div class="auqb" style="padding-top:0"><ul class="auev">${q.items.map((it, ii) => itemHTML(it, q.i, ii)).join('') || '<li class="muted">Nothing attached.</li>'}</ul></div></div>`).join('')}</div>` : ''}</div>`; }).join('')}`;
  $$('[data-avel]', app).forEach(b => b.onclick = () => { V.open[b.dataset.avel] = !V.open[b.dataset.avel]; draw(); });
  $('#avS', app).oninput = e => { V.s = e.target.value; clearTimeout(V.t); V.t = setTimeout(() => { draw(); const x = $('#avS'); x.focus(); x.setSelectionRange(x.value.length, x.value.length); }, 300); };
  $$('[data-avi]', app).forEach(b => b.onclick = () => { const [qi, ii] = b.dataset.avi.split('|'); openItem(pk.qs[+qi].items[+ii]); });
  $('#avPrint', app).onclick = printBinder;
}
async function showForm(id) {
  const w = window.open('', '_blank'); if (!w) return toast('Allow pop-ups for this page to open records', 'bad');
  w.document.write('<p style="font:14px system-ui;padding:20px">Loading…</p>');
  try { const f = await V.be.get('audforms/' + id); w.document.open(); w.document.write(f ? f.html : '<p style="font:14px system-ui;padding:20px">That record isn’t in the binder any more.</p>'); w.document.close(); }
  catch (e) { w.document.body.textContent = 'Couldn’t open it: ' + errText(e); }
}
function openItem(it) {
  if (it.k === 'file') return openViewer(V.be, { title: it.title, fileId: it.fileId, ftype: it.ftype });
  if (it.k === 'page') return openViewer(V.be, { title: it.title, fileId: it.fileId, ftype: it.ftype }, { page: it.p });
  if (it.k === 'snap') return showForm(it.id);
  if (it.k === 'forms') { if (it.ids.length === 1) return showForm(it.ids[0].id);
    const d = dlg(it.txt, it.ids.length ? `<ul class="tclist">${it.ids.map(x => `<li><button class="link" type="button" data-avf="${esc(x.id)}">${esc(x.t)}</button></li>`).join('')}</ul>` : '<p class="muted">None in this period.</p>');
    $$('[data-avf]', d).forEach(b => b.onclick = () => showForm(b.dataset.avf)); }
}
function printBinder() {
  const pk = V.pk;
  const pages = pk.elements.map((n, ei) => `<section class="pg page">${ei === 0 ? header('COR audit binder', `${esc(pk.co.name)} · records ${esc(dLong(pk.from))} to ${esc(dLong(pk.to))}`, pk.co) : ''}<h2 style="font-size:15px">${ei + 1}. ${esc(n)}</h2>
    ${pk.qs.filter(q => q.el === ei + 1).map(q => `<div style="break-inside:avoid;border-bottom:1px solid #dde3e8;padding:6px 0"><div><b>${q.n || '＋'}</b> ${esc(q.q)}${q.m ? ` <span class="muted">(${q.m}, ${q.pts} pts)</span>` : ''}${q.na ? ' · <b>N/A</b>' : ''}</div>
      ${q.items.length ? `<ul style="margin:2px 0 0 18px;padding:0">${q.items.map(it => `<li>${esc(it.txt)}${it.k === 'link' ? ` <span class="muted">${esc(it.url)}</span>` : ''}</li>`).join('')}</ul>` : ''}</div>`).join('')}</section>`).join('');
  printDoc('COR audit binder', pages);
}
