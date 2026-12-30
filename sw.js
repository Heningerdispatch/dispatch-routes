// Offline support: keeps the app's own files and the Firebase library on the phone.
// Own files: network first (so updates arrive), cached copy when there's no signal. Firebase library: cache first.
const CACHE = 'dispatch-routes-v336';
const FB = 'https://www.gstatic.com/firebasejs/10.14.1/';
const FACE = 'https://cdn.jsdelivr.net/npm/@vladmandic/face-api@1.7.15/', FCACHE = 'face-check-1.7.15';   // face check library and models: own cache, kept across updates
const SHELL = ['./', './index.html', './admin.html', './app.css', './forecast.js', './clients.js', './dailytask.js', './qr.js', './labels.js', './dupcheck.js', './backend.js', './backend-firebase.js', './firebase-config.js',
  './common.js', './timeclock.js', './safetyforms.js', './safetydocs.js', './safetyctl.js', './filestore.js', './quiz.js', './quizdata.js', './crewincident.js', './crewhome.js', './drawings.js', './inventory.js', './ocrinv.js', './jwapp.js', './messages.js', './weather.js', './caticons.js', './printkit.js', './coraudit.js', './coraudit-data.js', './auditview.js', './onboarding.js', './improve.js', './internal.js', './accounting.js', './cardreceipts.js', './rscan.js', './myday.js', './applock.js', './ticketedit.js', './groups.js', './purchasing.js', './assets.js', './checklists.js', './workorders.js', './unitpick.js', './scan.js', './nektar.js', './contracts.js', './estimates.js', './workflow.js', './balance.js', './incidents.js', './crew.js', './giftrun.html', './projects.js', './giftdata.js', './giftadmin.js', './admin.js', './manifest.webmanifest', './admin.webmanifest', './setup.html', './icon-192.png', './icon-512.png',
  FB + 'firebase-app.js', FB + 'firebase-auth.js', FB + 'firebase-firestore.js'];
self.addEventListener('install', e => {
  e.waitUntil(caches.open(CACHE).then(c => Promise.all(SHELL.map(u => c.add(new Request(u, { cache: 'reload' })).catch(() => {})))).then(() => self.skipWaiting()));
});
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== CACHE && k !== FCACHE && !k.startsWith('pdfjs') && !k.startsWith('html2pdf')).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.href.startsWith('https://cdnjs.cloudflare.com/ajax/libs/html2pdf.js/0.10.1/')) {   // PDF maker for Share PDF on phones: kept once fetched
    e.respondWith(caches.open('html2pdf-0.10.1').then(c => c.match(req).then(hit => hit || fetch(req).then(res => { if (res.ok) c.put(req, res.clone()); return res; }))));
    return;
  }
  if (url.href.startsWith('https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/')) {   // document viewer: own cache, kept across updates, so manuals open offline
    e.respondWith(caches.open('pdfjs-3.11.174').then(c => c.match(req).then(hit => hit || fetch(req).then(res => { if (res.ok) c.put(req, res.clone()); return res; }))));
    return;
  }
  if (url.href.startsWith(FACE)) {
    e.respondWith(caches.open(FCACHE).then(c => c.match(req).then(hit => hit || fetch(req).then(res => { if (res.ok) c.put(req, res.clone()); return res; }))));
    return;
  }
  if (url.href.startsWith(FB)) {
    e.respondWith(caches.match(req).then(hit => hit || fetch(req).then(res => { if (res.ok) { const copy = res.clone(); caches.open(CACHE).then(c => c.put(req, copy)); } return res; })));
    return;
  }
  if (url.origin !== self.location.origin) return;   // Firestore/Auth traffic is handled by Firebase itself
  e.respondWith(fetch(req).then(res => {
    if (res.ok) { const copy = res.clone(); caches.open(CACHE).then(c => c.put(req, copy)); }
    return res;
  }).catch(() => caches.match(req, { ignoreSearch: true }).then(hit => hit || caches.match('./index.html'))));
});
