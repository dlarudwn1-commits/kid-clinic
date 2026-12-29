// 앱 틀은 저장해 두고, 병원 자료는 새것을 먼저 받는다. 연결이 끊기면 마지막으로 받은 자료를 쓴다.
const CACHE = 'clinic-__VERSION__';
const SHELL = ['./', 'app.js', 'style.css', 'fonts.css', 'icon.svg', 'app.webmanifest', 'lib/geo.js', 'lib/hours.js', 'lib/names.js', 'lib/view.js', 'lib/sheet.js', 'lib/card.js', 'lib/paper.js', 'lib/qr.js', 'lib/qrcode.js', 'card.js', 'paper.js', 'paper/'];
self.addEventListener('install', (e) => e.waitUntil(caches.open(CACHE).then((c) => c.addAll(SHELL)).then(() => self.skipWaiting())));
self.addEventListener('activate', (e) => e.waitUntil(caches.keys().then((ks) => Promise.all(ks.filter((k) => k !== CACHE).map((k) => caches.delete(k)))).then(() => self.clients.claim())));
self.addEventListener('fetch', (e) => {
  if (e.request.method !== 'GET' || !e.request.url.startsWith(self.registration.scope)) return;
  e.respondWith(fetch(e.request).then((res) => {
    if (res.ok) { const copy = res.clone(); caches.open(CACHE).then((c) => c.put(e.request, copy)); }
    return res;
  }).catch(async () => (await caches.match(e.request, { ignoreSearch: true })) ?? Response.error()));
});
