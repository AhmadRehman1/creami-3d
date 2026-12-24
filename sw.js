// Keeps a whole copy of the app on the device and always opens from it, so it starts fast and works with no signal.
// A new version downloads in the background. Only a complete set, with every file checked, ever replaces the old one.
// stamp.py fills in the list below. Run it after changing any file, or nobody gets the change.
const FILES = {
  './': '574b0dc36635',
  'style.css': 'aa3e987f9767',
  'manifest.webmanifest': '76154ef9e744',
  'creami-data.json': '56e7523295dd',
  'icons/icon-180.png': 'ebb4570a4187',
  'icons/icon-192.png': 'd8905157db6a',
  'icons/icon-512.png': 'f28feb8dc1ed',
  'src/contents.js': '3156ced1ae98',
  'src/explore.js': 'bf201b4a3f97',
  'src/ingredients.js': '6839af48095f',
  'src/machine.js': '44426ce54d63',
  'src/main.js': '7c9be4bd05a5',
  'src/parse.js': 'd8b409a40b8c',
  'src/place.js': 'b59758161ca0',
  'src/shapes.js': '7c4f4177c380',
  'src/stage.js': 'c534a264edb0',
  'src/store.js': '71f72f8d1241',
  'src/sync.js': 'dee22a7eea5a',
  'src/timeline.js': '723b060f0a65',
  'vendor/BufferGeometryUtils.js': 'c25b7930e570',
  'vendor/OrbitControls.js': '80efaadea4f8',
  'vendor/RoomEnvironment.js': '85869bdd22f7',
  'vendor/RoundedBoxGeometry.js': 'd20aeaf7077c',
  'vendor/three.module.min.js': '08fd7545d13d',
  'vendor/bricolage-grotesque-latin-wght-normal.woff2': '183c5d98c55e',
};
const CACHE = 'creami-3d-926c5bc6b3';
const print = async (b) => [...new Uint8Array(await crypto.subtle.digest('SHA-256', b))].slice(0, 6).map((x) => x.toString(16).padStart(2, '0')).join('');
self.addEventListener('install', (e) => e.waitUntil((async () => {
  const c = await caches.open(CACHE);
  try {
    await Promise.all(Object.entries(FILES).map(async ([f, want]) => {
      const r = await fetch(f, { cache: 'no-cache' }), b = await r.arrayBuffer(); if (!r.ok || (await print(b)) !== want) throw new Error(`${f} is not ready`);
      await c.put(f, new Response(b, { headers: { 'Content-Type': r.headers.get('Content-Type') || '' } }));
    }));
  } catch (x) { await caches.delete(CACHE); throw x; } // half a version is worse than the old one: keep that and try again next time
})()));
self.addEventListener('message', (e) => { if (e.data === 'go') self.skipWaiting(); }); // main.js says when
self.addEventListener('activate', (e) => e.waitUntil((async () => { for (const k of await caches.keys()) if (k.startsWith('creami-3d') && k !== CACHE) await caches.delete(k); await self.clients.claim(); })()));
self.addEventListener('fetch', (e) => {
  const r = e.request; if (r.method !== 'GET' || new URL(r.url).origin !== location.origin) return;
  e.respondWith((async () => { const c = await caches.open(CACHE); return (await c.match(r, { ignoreSearch: true })) || (r.mode === 'navigate' && (await c.match('./'))) || fetch(r); })());
});
