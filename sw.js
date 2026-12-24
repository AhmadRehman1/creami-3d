// Keeps a copy of the app on the device so it opens with no signal. When online, the newest version always wins.
const CACHE = 'creami-3d', FILES = ['./', 'style.css', 'manifest.webmanifest', 'creami-data.json', 'icons/icon-180.png', 'icons/icon-192.png', 'icons/icon-512.png',
  ...['main', 'stage', 'explore', 'machine', 'shapes', 'contents', 'timeline', 'ingredients', 'parse', 'store', 'sync'].map((f) => `src/${f}.js`),
  ...['three.module.min.js', 'OrbitControls.js', 'RoomEnvironment.js', 'RoundedBoxGeometry.js', 'BufferGeometryUtils.js', 'bricolage-grotesque-latin-wght-normal.woff2'].map((f) => `vendor/${f}`)];
self.addEventListener('install', (e) => e.waitUntil(caches.open(CACHE).then((c) => c.addAll(FILES.map((f) => new Request(f, { cache: 'reload' })))).then(() => self.skipWaiting())));
self.addEventListener('activate', (e) => e.waitUntil(self.clients.claim()));
self.addEventListener('fetch', (e) => {
  const r = e.request; if (r.method !== 'GET' || new URL(r.url).origin !== location.origin) return;
  e.respondWith((async () => {
    const c = await caches.open(CACHE), saved = () => c.match(r, { ignoreSearch: true });
    const net = fetch(r, { cache: 'no-cache' }).then((x) => { if (x.ok) c.put(r.url.split(/[?#]/)[0], x.clone()); return x; });
    const slow = new Promise((ok) => setTimeout(ok, 3500)).then(saved); // weak signal: use the copy rather than wait
    net.catch(() => {}); return (await Promise.race([net.catch(saved), slow])) || net;
  })());
});
