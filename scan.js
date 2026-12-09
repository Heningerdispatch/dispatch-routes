// Scanning a barcode: the phone's camera (Android's built-in reader, or a small reader loaded the first time on iPhone),
// or type it in — a Bluetooth / USB scanner gun types into that box too. Resolves with the code, or null if closed.
import { esc, toast } from './common.js';
const LIB = 'https://cdn.jsdelivr.net/npm/html5-qrcode@2.3.8/html5-qrcode.min.js';
let libP = null;
const loadLib = () => libP || (libP = new Promise((res, rej) => { const s = document.createElement('script'); s.src = LIB; s.onload = () => res(window.Html5Qrcode); s.onerror = () => { libP = null; rej(new Error('couldn’t load the scanner')); }; document.head.appendChild(s); }));
export function scanCode(title = 'Scan a barcode') {
  return new Promise(resolve => {
    // A <dialog> of its own, so it shows above any window that's already open (receiving, taking parts out).
    const ov = document.createElement('dialog'); ov.className = 'scanov'; ov.setAttribute('aria-label', title);
    ov.innerHTML = `<div class="scanbox"><div class="scanhd"><b>📷 ${esc(title)}</b><button class="btn sm" type="button" data-sx>✕ Close</button></div>
      <div id="scanV" class="scanv"><video playsinline muted></video></div><p class="small muted" id="scanMsg">Point the camera at the barcode. It picks it up on its own.</p>
      <label class="f" for="scanT">Or type it in (a scanner gun types here too)</label><div class="row" style="gap:6px;flex-wrap:nowrap"><input id="scanT" autocomplete="off" autocapitalize="characters"><button class="btn primary" type="button" data-sok>Use</button></div></div>`;
    document.body.appendChild(ov); ov.showModal(); ov.addEventListener('cancel', e => { e.preventDefault(); finish(null); });
    let done = false, stream = null, timer = null, h5 = null;
    const finish = v => { if (done) return; done = true; clearInterval(timer); if (stream) stream.getTracks().forEach(t => t.stop());
      if (h5) { try { h5.stop().catch(() => {}); } catch (e) {} } try { ov.close(); } catch (e) {} ov.remove(); resolve(v ? String(v).trim() : null); };
    ov.querySelector('[data-sx]').onclick = () => finish(null);
    ov.querySelector('[data-sok]').onclick = () => { const v = ov.querySelector('#scanT').value.trim(); if (!v) return toast('Scan or type the code', 'bad'); finish(v); };
    ov.querySelector('#scanT').onkeydown = e => { if (e.key === 'Enter') { e.preventDefault(); ov.querySelector('[data-sok]').click(); } };
    const msg = t => { const m = ov.querySelector('#scanMsg'); if (m) m.textContent = t; };
    (async () => {
      try {
        if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) throw new Error('this browser can’t use the camera');
        if ('BarcodeDetector' in window) {
          const det = new window.BarcodeDetector(); stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'environment' } }); if (done) return finish(null);
          const v = ov.querySelector('video'); v.srcObject = stream; await v.play();
          timer = setInterval(async () => { try { const r = await det.detect(v); if (r && r[0] && r[0].rawValue) { if (navigator.vibrate) navigator.vibrate(60); finish(r[0].rawValue); } } catch (e) {} }, 250);
          return;
        }
        const H = await loadLib(); if (done) return;
        ov.querySelector('#scanV').innerHTML = '<div id="scanH"></div>'; h5 = new H('scanH');
        await h5.start({ facingMode: 'environment' }, { fps: 10, qrbox: { width: 260, height: 140 } }, txt => { if (navigator.vibrate) navigator.vibrate(60); finish(txt); }, () => {});
      } catch (e) { msg(`Camera isn’t available (${e && e.message ? e.message : 'no camera'}). Type the code instead.`); const v = ov.querySelector('#scanV'); if (v) v.hidden = true; }
    })();
  });
}
