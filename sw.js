// غيّر رقم النسخة عند تحديث التطبيق لإجبار الجوال على تحميل الملفات الجديدة
const CACHE = 'camp-v9';
const FONTS = ['arabic', 'latin'].flatMap(s => [400, 600, 700, 800].map(w => `./cairo-${s}-${w}-normal.woff2`));
const ASSETS = ['./', './index.html', './style.css', './app.js', './dist.js', './xlsx.js', './jsqr.js', './config.js', './manifest.webmanifest',
  './icon-192.png', './icon-512.png', './icon-maskable-512.png', ...FONTS];

self.addEventListener('install', e => {
  e.waitUntil(caches.open(CACHE).then(c => Promise.allSettled(ASSETS.map(a => c.add(a)))).then(() => self.skipWaiting()));
});

self.addEventListener('activate', e => {
  e.waitUntil(caches.keys()
    .then(keys => Promise.all(keys.filter(k => k !== CACHE).map(k => caches.delete(k))))
    .then(() => self.clients.claim()));
});

// ملفات التطبيق: من الكاش فوراً، وتتحدث في الخلفية (stale-while-revalidate)
self.addEventListener('fetch', e => {
  const r = e.request;
  if (r.method !== 'GET') return;
  if (new URL(r.url).origin !== location.origin) return; // طلبات Firebase لا تمر من هنا
  e.respondWith((async () => {
    const c = await caches.open(CACHE);
    const hit = await c.match(r, { ignoreSearch: true });
    const net = fetch(r).then(res => { if (res && res.ok) c.put(r, res.clone()); return res; }).catch(() => null);
    if (hit) { e.waitUntil(net); return hit; }
    const res = await net;
    if (res) return res;
    if (r.mode === 'navigate') return (await c.match('./index.html')) || Response.error();
    return Response.error();
  })());
});
