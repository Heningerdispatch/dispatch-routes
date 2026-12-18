// Keeping the customer list clean: when someone types a NEW customer name, show the customers it might already be
// ("Avenue" → Avenue Living, "Wajax Power" → Wajax Power Systems, "Cadilac Fairview" → Cadillac Fairview) with a one-tap "Use this".
import { esc } from './common.js';

// Words that don't tell two customers apart.
const NOISE = new Set(['inc', 'incorporated', 'ltd', 'limited', 'corp', 'corporation', 'co', 'company', 'the', 'llc', 'ltee', 'lp', 'of', 'and']);
export const normName = n => String(n || '').toLowerCase().replace(/&/g, ' and ').replace(/['’`]/g, '').replace(/[^a-z0-9]+/g, ' ').trim().split(' ').filter(w => w && !NOISE.has(w)).join(' ');
function lev(a, b) {   // edit distance (typos)
  if (a === b) return 0; if (!a.length) return b.length; if (!b.length) return a.length;
  let p = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) { const c = [i]; for (let j = 1; j <= b.length; j++) c[j] = Math.min(p[j] + 1, c[j - 1] + 1, p[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1)); p = c; }
  return p[b.length];
}
// 0 to 1: how alike two customer names are.
export function nameScore(a, b) {
  const x = normName(a), y = normName(b); if (!x || !y) return 0; if (x === y) return 1;
  const xs = x.replace(/ /g, ''), ys = y.replace(/ /g, ''); if (xs === ys) return 1;   // "Heninger" / "Hen inger"
  const tx = x.split(' '), ty = y.split(' ');
  const starts = (s, l) => l.length < s.length && s.slice(0, l.length).every((w, i) => w === l[i]);   // "avenue" is the start of "avenue living"
  if (starts(tx, ty) || starts(ty, tx)) return 0.88;
  const near = (w, v) => w === v || (w.length > 3 && v.length > 3 && lev(w, v) <= (Math.max(w.length, v.length) > 7 ? 2 : 1));
  const shared = tx.filter(w => ty.some(v => near(w, v))).length, jac = shared / (tx.length + ty.length - shared);
  const lr = 1 - lev(xs, ys) / Math.max(xs.length, ys.length);
  const firstSame = near(tx[0], ty[0]) && tx[0].length > 3 ? 0.62 : 0;   // same distinctive first word: "Wajax Power" / "Wajax Equipment"
  return Math.min(0.95, Math.max(jac, lr, firstSame));   // only the same name (spacing, case, "Inc." aside) counts as exact
}
// The closest existing customers (best first). An exact match (case and "Inc." aside) comes back with score 1.
export function similarNames(name, list, min = 0.6, max = 4) {
  if (normName(name).length < 2) return [];
  const seen = new Set();
  return list.filter(n => n && !seen.has(n.toLowerCase()) && seen.add(n.toLowerCase())).map(n => ({ name: n, score: nameScore(name, n) })).filter(m => m.score >= min).sort((a, b) => b.score - a.score).slice(0, max);
}
// Live hints under a "new customer" box. list(): existing names. use(name): pick an existing one instead.
// Returns check(): null when the name looks new, or { name, score, exact } for the closest match, so Save can ask once.
export function dupHints(input, list, use, { quietExact = false } = {}) {
  if (!input) return () => null;
  let box = input.nextElementSibling && input.nextElementSibling.classList.contains('duphint') ? input.nextElementSibling : null;
  if (!box) { box = document.createElement('div'); box.className = 'duphint small'; input.insertAdjacentElement('afterend', box); }
  const paint = () => { const v = input.value.trim(), m = similarNames(v, list());
    if (!m.length || (quietExact && m[0].score === 1)) { box.innerHTML = ''; return; }   // quietExact: picking an existing customer by name is fine
    const ex = m[0].score === 1;
    box.innerHTML = `<div class="dupwarn">${ex ? `⚠️ <b>${esc(m[0].name)}</b> is already a customer.` : '🔎 Already a customer? Check before adding a new one:'}</div>
      <div class="row" style="gap:6px;flex-wrap:wrap;margin-top:4px">${m.map(x => `<button type="button" class="btn sm" data-dupuse="${esc(x.name)}">Use <b>${esc(x.name)}</b></button>`).join('')}</div>`;
    box.querySelectorAll('[data-dupuse]').forEach(b => b.onclick = () => { use(b.dataset.dupuse); box.innerHTML = ''; }); };
  let t; input.addEventListener('input', () => { clearTimeout(t); t = setTimeout(paint, 200); }); paint();
  return () => { const m = similarNames(input.value.trim(), list(), 0.75, 1)[0]; return m ? { ...m, exact: m.score === 1 } : null; };
}
