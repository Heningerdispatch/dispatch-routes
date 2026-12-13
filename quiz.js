// Health and Safety Training Quiz on the crew phone. The office sends it (employee profile → "Send the safety quiz", or to all crew);
// the person sees "📝 Take the safety quiz" on their HL crew app. 100% is required: after each try, only the questions they got wrong come back.
// sfquizask/{personId} = { pid, at, by }    sfquiz/{id} = { pid, name, first, total, tries, passed, at }
import { $, $$, esc, toast, errText } from './common.js';
import { QUIZ } from './quizdata.js';
import { crewDocsAll, openViewer, unpublished } from './safetydocs.js';
import { printDoc, logoURL } from './printkit.js';

const Q = { asks: [], results: [] };
export const quizState = Q;
export function watchQuiz(ctx, redraw) {
  ctx.unsubs.push(ctx.backend.watchList('sfquizask', [], a => { Q.asks = a; redraw(); }, () => {}));
  ctx.unsubs.push(ctx.backend.watchList('sfquiz', [], r => { Q.results = r; redraw(); }, () => {}));
}
export const lastPass = pid => Q.results.filter(r => r.pid === pid && r.passed).sort((a, b) => b.at - a.at)[0] || null;
// Sent and not passed since it was sent.
export const quizPending = () => Q.asks.filter(a => { const p = lastPass(a.pid); return !p || p.at < a.at; });
export async function sendQuiz(ctx, people) {
  try { await Promise.all(people.map(p => ctx.backend.set('sfquizask/' + p.id, { pid: p.id, at: Date.now(), by: ctx.me() }))); toast(people.length === 1 ? `Sent to ${people[0].name.split(' ')[0]}. It shows on their crew app.` : `Sent to ${people.length} people`); }
  catch (e) { toast(errText(e), 'bad'); }
}

/* ---------- Crew phone ---------- */
const KEY = pid => 'hl-quiz-' + pid;
export function startCrewQuiz(ctx) {
  const host = document.getElementById('quizbar'); if (!host) return () => {};
  let ask = null, passed = null;
  const paint = () => {
    const due = ask && (!passed || passed.at < ask.at);
    host.innerHTML = due ? `<div class="wrap"><button type="button" class="banner ${Date.now() - ask.at > 7 * 864e5 ? 'bad' : 'info'} signask" id="qzGo">📝 <b>Take the safety training quiz</b> <span class="small">${QUIZ.length} questions from the HSE manual · Tap to start ›</span></button></div>` : '';
    const b = $('#qzGo', host); if (b) b.onclick = () => takeQuiz(ctx);
  };
  const u1 = ctx.backend.watch('sfquizask/' + ctx.me(), a => { ask = a; paint(); }, () => {});
  const u2 = ctx.backend.watchList('sfquiz', [['pid', '==', ctx.me()]], rs => { passed = rs.filter(r => r.passed).sort((a, b) => b.at - a.at)[0] || null; paint(); }, () => {});
  return () => { u1(); u2(); host.innerHTML = ''; };
}
function takeQuiz(ctx) {
  const pid = ctx.me(), me = ctx.people().find(p => p.id === pid) || {};
  let st; try { st = JSON.parse(localStorage.getItem(KEY(pid))); } catch (e) { st = null; }
  if (!st || !st.left) st = { left: QUIZ.map((_, i) => i), ans: {}, tries: 0, first: null };
  const ov = document.createElement('div'); ov.className = 'pdfv';
  document.body.appendChild(ov); document.body.style.overflow = 'hidden';
  const save = () => { try { localStorage.setItem(KEY(pid), JSON.stringify(st)); } catch (e) {} };
  const close = () => { ov.remove(); document.body.style.overflow = ''; };
  const paint = (wrong = null) => {
    const n = st.left.length, done = st.left.filter(i => st.ans[i] != null).length;
    ov.innerHTML = `<div class="pdfvh"><button class="btn sm" type="button" data-q="close">‹ Later</button><b class="pdfvt">📝 Safety training quiz</b><span class="small pdfvn">${done} of ${n} answered</span></div>
      <div class="wrap" style="overflow:auto;flex:1;padding-bottom:90px">
        ${wrong ? `<div class="banner warn" style="margin-top:10px">${wrong.right} of ${wrong.total} right. Have another look at the ${n} you missed below. You need all of them right to pass.</div>`
          : st.tries ? '' : `<p class="small muted" style="margin-top:10px">${QUIZ.length} questions from the Heninger HSE manual. You need 100% to pass: after you submit, any you got wrong come back so you can fix them. Your answers are kept on this phone if you stop part way.</p>`}
        ${st.left.map((i, k) => { const [q, opts] = QUIZ[i]; return `<div class="card qz"><p style="margin:0 0 6px"><b>${k + 1}.</b> ${esc(q)}</p>${opts.map((o, j) => `<label class="qzo"><input type="radio" name="q${i}" value="${j}" ${st.ans[i] === j ? 'checked' : ''}> <span>${'ABCD'[j]}. ${esc(o)}</span></label>`).join('')}${(f => f ? `<button type="button" class="link small" data-qlook="${i}" style="margin-top:4px">📘 Look it up: ${esc(f.t)}</button>` : '')(lookFor(i))}</div>`; }).join('')}
      </div>
      <div class="pdfvf"><span class="small">${done === n ? 'All answered.' : `${n - done} left to answer`}</span><button class="btn primary" type="button" data-q="submit" ${done === n ? '' : 'disabled'}>Submit</button></div>`;
  };
  ov.addEventListener('change', e => { const el = e.target; if (el.name && el.name.startsWith('q')) { st.ans[+el.name.slice(1)] = +el.value; save(); const n = st.left.length, done = st.left.filter(i => st.ans[i] != null).length; $('.pdfvn', ov).textContent = `${done} of ${n} answered`; const b = $('[data-q="submit"]', ov); b.disabled = done !== n; b.previousElementSibling.textContent = done === n ? 'All answered.' : `${n - done} left to answer`; } });
  ov.addEventListener('click', async e => { const lk = e.target.closest('[data-qlook]'); if (lk) { const f = lookFor(+lk.dataset.qlook); if (f) openViewer(ctx.backend, f.d, { page: f.pg || 1 }); return; }
    const b = e.target.closest('[data-q]'); if (!b) return;
    if (b.dataset.q === 'close') return close();
    if (b.dataset.q === 'cert') return printCert(me.name || '', { first: st.first, total: QUIZ.length, tries: st.tries, at: Date.now() });
    if (b.dataset.q === 'submit') {
      const total = st.left.length, wrongs = st.left.filter(i => st.ans[i] !== QUIZ[i][2]); st.tries++;
      if (st.first == null) st.first = QUIZ.length - wrongs.length;
      if (wrongs.length) { wrongs.forEach(i => { delete st.ans[i]; }); st.left = wrongs; save(); paint({ right: total - wrongs.length, total }); $('.wrap', ov).scrollTop = 0; return; }
      try {
        await ctx.backend.set('sfquiz/' + ctx.backend.newId('sfquiz'), { pid, name: me.name || '', first: st.first, total: QUIZ.length, tries: st.tries, passed: true, at: Date.now() });
        localStorage.removeItem(KEY(pid));
        ov.innerHTML = `<div class="wrap" style="padding-top:30px"><div class="card" style="text-align:center"><div style="font-size:3rem">🎉</div><h2>Passed: 100%</h2><p>Thanks, ${esc((me.name || '').split(' ')[0])}. ${st.tries > 1 ? `You got ${st.first} of ${QUIZ.length} on the first try and fixed the rest.` : 'All right on the first try!'} The office can see your result.</p><button class="btn" type="button" data-q="cert">🎓 My certificate</button> <button class="btn primary" type="button" data-q="close">Done</button></div></div>`;
      } catch (err) { toast(errText(err), 'bad'); }
    } });
  paint();
}
void $$;

/* Open book: each question gets a link to the part of the manual that answers it — the split-out document if there is one, otherwise
   the manual at that page. Matched by the words in the question and its right answer against the document titles. */
const STOP = new Set('what when which where should must with that this from your their they have does before after during into about there these those would could being been what’s workers worker employee employees company heninger following true false correct always never most must'.split(' '));
const words = t => String(t || '').toLowerCase().replace(/[^a-z0-9 ]+/g, ' ').split(/\s+/).filter(w => w.length > 3 && !STOP.has(w)).map(w => w.slice(0, 6));
const lookCache = {};
function lookFor(i) {
  if (i in lookCache) return lookCache[i];
  const [q, opts, ok] = QUIZ[i], qw = new Set([...words(q), ...words(opts[ok])]), docs = crewDocsAll().filter(d => !unpublished(d) && !(d.ctl && d.ctl.status === 'retired') && !/forms|certificates/i.test(d.cat || ''));
  const cands = [...docs.filter(d => !(d.toc || []).length).map(d => ({ d, t: d.title, pg: 1 })), ...docs.filter(d => (d.toc || []).length).flatMap(d => d.toc.filter(([, , sec]) => !/forms|quiz/i.test(sec || '')).map(([pg, t]) => ({ d, t, pg })))];
  let best = null, bs = 0; for (const c of cands) { const sc = words(c.t).filter(w => qw.has(w)).length + (c.pg === 1 && !(c.d.toc || []).length ? 0.1 : 0); if (sc > bs) { bs = sc; best = c; } }
  return (lookCache[i] = bs >= 1 ? best : null);
}
/* Certificate of completion: the quiz, plus the manual reading if it's done. */
export function printCert(name, q, read) {
  const dl = ms => new Date(ms).toLocaleDateString('en-CA', { month: 'long', day: 'numeric', year: 'numeric' });
  printDoc('Certificate ' + name, `<section class="pg" style="padding:40px"><div style="border:6px double #1f3b2d;padding:40px 50px;text-align:center;min-height:560px;display:flex;flex-direction:column;justify-content:center">
    <img src="${logoURL()}" alt="Heninger Landscaping" style="height:80px;margin:0 auto 14px">
    <div style="letter-spacing:.2em;color:#1f3b2d;font-size:14px;text-transform:uppercase">Certificate of completion</div>
    <div style="font-size:36px;font-weight:700;margin:22px 0 6px;color:#14202b">${esc(name)}</div>
    <div style="font-size:15px">has completed the</div>
    <div style="font-size:22px;font-weight:700;margin:6px 0 4px;color:#1f3b2d">Health & Safety Orientation</div>
    <div style="font-size:14px;color:#333">Heninger Landscaping HSE Manual · training quiz passed at 100% (${q.total} questions${q.first != null ? `, ${q.first} right on the first try` : ''})${read ? `<br>Safety manual reading: all ${read.n} documents read and signed ${esc(dl(read.at))}` : ''}</div>
    <div style="font-size:15px;margin-top:18px">on <b>${esc(dl(q.at))}</b></div>
    <div style="display:flex;justify-content:space-around;margin-top:60px;font-size:12px"><div style="border-top:1px solid #333;padding-top:4px;width:220px">Safety Coordinator</div><div style="border-top:1px solid #333;padding-top:4px;width:220px">Date</div></div>
  </div></section>`, { landscape: true });
}
