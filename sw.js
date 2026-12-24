/* RADAR Service Worker v6 — tek dosya index.html */
const V = 'radar-v214';
const SHELL = [
  './', './index.html', './manifest.json',
  './icon-192.png', './icon-512.png', './icon-maskable-512.png',
  './apple-touch-icon.png', './favicon-32.png', './logo.png',
  './app.js?v=214',
  './style.css?v=214',
  './js/push.js?v=214',
  './js/layout.js?v=214',
  './js/stats.js?v=214',
  './js/feed.js?v=214',
  './js/home.js?v=214',
  './js/market.js?v=214',
  './js/radio.js?v=214',
  './js/scores.js?v=214',
  './js/settings.js?v=214',
  './js/state.js?v=214',
  './js/tools.js?v=214',
  './js/util.js?v=214'
];
const INDEX = './index.html';

self.addEventListener('install', e => {
  e.waitUntil(
    caches.open(V)
      .then(c => Promise.allSettled(SHELL.map(u => c.add(new Request(u, { cache: 'reload' })))))
    /* skipWaiting yok: yeni sürüm bekler, kullanıcı bandaki "Yenile"ye basınca SKIP_WAITING ile devralır
       (aksi halde radyo/okuma sırasında sayfa habersiz yenileniyordu). İlk kurulumda zaten bekleme olmaz. */
  );
});

self.addEventListener('activate', e => {
  e.waitUntil((async () => {
    const keys = await caches.keys();
    await Promise.all(keys.filter(k => k !== V).map(k => caches.delete(k)));
    if (self.registration.navigationPreload) {
      try { await self.registration.navigationPreload.enable(); } catch (_) {}
    }
    await self.clients.claim();
  })());
});

/* Telefon bildirimi: içerik radar-notify'dan şifreli gelir {t:başlık, b:metin, u:adres, g:grup} */
self.addEventListener('push', e => {
  let d = {};
  try { d = e.data.json() || {}; } catch (_) {}
  e.waitUntil(self.registration.showNotification(String(d.t || 'RADAR'), {
    body: String(d.b || ''), tag: String(d.g || 'radar'), renotify: true, icon: './icon-192.png', badge: './favicon-32.png', data: { u: String(d.u || './') }
  }));
});
/* Açık pencere varsa sayfa yenilenmeden açılır (radyo kesilmesin); yoksa yeni pencere. Yalnız kendi adresimiz. */
self.addEventListener('notificationclick', e => {
  e.notification.close();
  const kok = new URL('./', self.location);
  let u = new URL((e.notification.data && e.notification.data.u) || './', kok);
  if (!u.href.startsWith(kok.href)) u = kok;
  e.waitUntil((async () => {
    const w = (await self.clients.matchAll({ type: 'window' })).find(c => { const p = new URL(c.url).pathname; return p === kok.pathname || p === kok.pathname + 'index.html'; });
    if (!w) return self.clients.openWindow(u.href);
    w.postMessage({ radar: 'ac', q: u.search });
    return w.focus();
  })());
});

self.addEventListener('message', e => {
  if (e.data === 'SKIP_WAITING') self.skipWaiting();
});

const jsonFallback = path => new Response(
  path.endsWith('archive/index.json') ? '{"dates":[]}' : '{"items":[]}',
  { status: 200, headers: { 'Content-Type': 'application/json; charset=utf-8' } }
);

self.addEventListener('fetch', e => {
  const r = e.request;
  if (r.method !== 'GET') return;

  const u = new URL(r.url);
  if (u.origin !== self.location.origin) return;
  if (r.headers.has('range')) return;
  if (u.pathname.endsWith('/sw.js')) return;
  if (u.pathname.endsWith('/admin.html')) return;   /* yönetici sayfası: önbelleğe/INDEX yedeğine girmez */

  /* Sayfa gezinmesi: önce ağ, çevrimdışıysa önbellek */
  if (r.mode === 'navigate') {
    e.respondWith((async () => {
      try {
        const pre = await e.preloadResponse;
        const res = pre || await fetch(r);
        const kok = new URL('./', self.location).pathname;
        if (res && res.ok && (u.pathname === kok || u.pathname === kok + 'index.html')) {
          const c = await caches.open(V);
          await c.put(INDEX, res.clone());
        }
        return res;
      } catch (_) {
        const c = await caches.open(V);
        return (await c.match(INDEX)) || (await c.match('./')) ||
          new Response('<!doctype html><meta charset="utf-8"><title>RADAR</title><body style="font:600 16px system-ui;padding:40px;background:#0B1020;color:#EEF2FF">Çevrimdışısın ve önbellek boş. Bağlanıp bir kez aç.</body>',
            { status: 503, headers: { 'Content-Type': 'text/html; charset=utf-8' } });
      }
    })());
    return;
  }

  /* JSON ve RSS: önce ağ, önbellek anahtarı sorgusuz (?t= yok sayılır) */
  if (u.pathname.endsWith('.json') || u.pathname.endsWith('.xml')) {
    const key = new Request(u.pathname);
    const isJson = u.pathname.endsWith('.json');
    e.respondWith((async () => {
      const c = await caches.open(V);
      try {
        const res = await fetch(r);
        if (res && res.ok) await c.put(key, res.clone());
        return res;
      } catch (_) {
        const hit = await c.match(key);
        if (hit) return hit;
        return isJson ? jsonFallback(u.pathname) : new Response('', { status: 504 });
      }
    })());
    return;
  }

  /* Kabuk varlıkları: önbellekten hemen ver, arka planda tazele */
  e.respondWith((async () => {
    const c = await caches.open(V);
    const hit = await c.match(r);
    const net = fetch(r).then(res => {
      if (res && res.ok && res.type === 'basic') c.put(r, res.clone());
      return res;
    }).catch(() => null);
    return hit || (await net) || new Response('', { status: 504 });
  })());
});
