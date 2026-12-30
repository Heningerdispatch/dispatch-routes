// Open the app with Face ID / fingerprint (or Windows Hello / Touch ID on a computer) instead of typing the PIN or password.
// People stay signed in on their own device. After they sign in or unlock, the app stays open for 4 hours: they can go in and out freely.
// After that, when the app has been closed or in the background for 30 minutes or more, it asks for the device's own unlock (the same passkey as Face ID clock-in). The face or fingerprint never leaves the device.
// If it fails or they'd rather not, "Use my PIN / password" signs them out to the normal sign-in screen.
// Devices that can't do it (or where the person said "not now") just stay signed in as before.
import { esc } from './common.js';

const IDLE = 30 * 60e3, OPEN = 4 * 3600e3;   // away this long → ask again, but never within 4 hours of the last sign-in / unlock
const b64u = buf => btoa(String.fromCharCode(...new Uint8Array(buf))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
const unb64u = s => Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/') + '==='.slice((s.length + 3) % 4)), c => c.charCodeAt(0));
const rnd = n => crypto.getRandomValues(new Uint8Array(n));
const ls = { get: k => { try { return localStorage.getItem(k); } catch (e) { return null; } }, set: (k, v) => { try { localStorage.setItem(k, v); } catch (e) {} }, del: k => { try { localStorage.removeItem(k); } catch (e) {} } };
async function canUnlock() { try { return !!(window.PublicKeyCredential && navigator.credentials && await PublicKeyCredential.isUserVerifyingPlatformAuthenticatorAvailable()); } catch (e) { return false; } }

// ctx: { personId, name: () => string, signOut, pinWord: 'PIN' | 'password', app: 'crew' | 'office' }
export function startLock(ctx) {
  const pk = 'hl-pk-' + ctx.personId, seenK = 'hl-seen-' + ctx.personId, noK = 'hl-lockno-' + ctx.personId, openK = 'hl-open-' + ctx.personId;
  const opened = () => ls.set(openK, String(Date.now()));
  let ov = null, timer = null, stopped = false;
  const touch = () => ls.set(seenK, String(Date.now()));
  const show = () => {
    if (ov || stopped) return;
    ov = document.createElement('div'); ov.className = 'applock'; ov.setAttribute('role', 'dialog'); ov.setAttribute('aria-label', 'Unlock the app');
    const nm = (ctx.name && ctx.name()) || '';
    ov.innerHTML = `<div class="box"><img src="logo.png" alt="Heninger Landscaping"><h2 style="margin:10px 0 4px">${nm ? 'Hi ' + esc(nm.split(' ')[0]) : 'Welcome back'}</h2>
      <p class="muted" style="margin:0 0 6px">Unlock with Face ID or your fingerprint${ctx.app === 'office' ? ' (or Windows Hello / Touch ID)' : ''}.</p><div class="small" id="alMsg" style="min-height:1.2em;color:#b8323a"></div>
      <button class="btn primary" type="button" id="alGo">🔓 Unlock</button><button class="btn" type="button" id="alPin">Use my ${esc(ctx.pinWord || 'PIN')} instead</button></div>`;
    document.body.appendChild(ov); document.body.style.overflow = 'hidden';
    ov.querySelector('#alGo').onclick = unlock; ov.querySelector('#alPin').onclick = () => { hide(); ls.del(seenK); ctx.signOut(); };
  };
  const hide = () => { if (ov) { ov.remove(); ov = null; document.body.style.overflow = ''; } touch(); opened(); };
  async function unlock() {
    const id = ls.get(pk), msg = ov && ov.querySelector('#alMsg'); if (!id) return hide();
    try {
      const a = await navigator.credentials.get({ publicKey: { challenge: rnd(32), allowCredentials: [{ type: 'public-key', id: unb64u(id) }], userVerification: 'required', timeout: 60000 } });
      const uv = (() => { try { return !!(new Uint8Array(a.response.authenticatorData)[32] & 4); } catch (e) { return true; } })();
      if (!uv) throw new Error('The device didn’t confirm it’s you.');
      hide();
    } catch (e) {
      if (e && e.name === 'InvalidStateError') ls.del(pk);
      if (msg) msg.textContent = e && e.name === 'NotAllowedError' ? 'Cancelled or not recognised. Try again, or use your ' + (ctx.pinWord || 'PIN') + '.' : (e && e.message) || 'That didn’t work on this device.';
    }
  }
  // Offer it once on a device that can do it.
  async function offer() {
    if (ls.get(pk) || ls.get(noK) || !ok() || !(await canUnlock()) || stopped) return;
    const box = document.createElement('div'); box.className = 'applock';
    box.innerHTML = `<div class="box"><img src="logo.png" alt=""><h2 style="margin:10px 0 4px">Open the app with Face ID?</h2><p class="muted">Next time, look at your ${ctx.app === 'office' ? 'device or use Windows Hello / Touch ID' : 'phone or touch the fingerprint sensor'} instead of typing your ${esc(ctx.pinWord || 'PIN')}. It asks again after the app has been closed for 30 minutes.</p>
      <p class="small muted">Your face or fingerprint stays on this device. Heninger never gets a copy.</p><button class="btn primary" type="button" data-y>Set it up</button><button class="btn" type="button" data-n>Not now</button></div>`;
    document.body.appendChild(box);
    box.querySelector('[data-n]').onclick = () => { ls.set(noK, '1'); box.remove(); };
    box.querySelector('[data-y]').onclick = () => {
      const nm = (ctx.name && ctx.name()) || 'HL user';
      navigator.credentials.create({ publicKey: { challenge: rnd(32), rp: { name: 'Heninger HL' }, user: { id: new TextEncoder().encode(ctx.personId), name: nm, displayName: nm },
        pubKeyCredParams: [{ type: 'public-key', alg: -7 }, { type: 'public-key', alg: -257 }], timeout: 60000, attestation: 'none',
        authenticatorSelection: { authenticatorAttachment: 'platform', userVerification: 'required', residentKey: 'discouraged' } } })
        .then(cr => { ls.set(pk, b64u(cr.rawId)); box.remove(); touch(); })
        .catch(() => { box.querySelector('h2').textContent = 'That didn’t work on this device'; box.querySelector('[data-y]').textContent = 'Try again'; });
    };
  }
  const ok = () => !ctx.allowed || ctx.allowed();
  const check = () => { if (stopped || !ls.get(pk) || !ok()) return; if (Date.now() - (+ls.get(openK) || 0) < OPEN) return touch(); const seen = +ls.get(seenK) || 0; if (Date.now() - seen >= IDLE) show(); else touch(); };
  const vis = () => { if (document.visibilityState === 'hidden') { if (!ov) touch(); } else check(); };
  document.addEventListener('visibilitychange', vis);
  timer = setInterval(() => { if (document.visibilityState === 'visible' && !ov) touch(); }, 60e3);
  if (ctx.fresh || Date.now() - (+ls.get('hl-fresh') || 0) < 3 * 60e3) { opened(); ls.del('hl-fresh'); }   // just signed in with their PIN / password
  if (ls.get(pk)) check(); else { touch(); setTimeout(offer, 4000); }
  return () => { stopped = true; clearInterval(timer); document.removeEventListener('visibilitychange', vis); if (ov) { ov.remove(); ov = null; document.body.style.overflow = ''; } };
}
