/* Ahor-K Fighters · service worker (v6 de ciclo de vida, válido para v123 en adelante)
   - La versión llega en la URL con la que se registra: sw.js?v=<GAME_VER>. Subir el juego con un GAME_VER nuevo
     instala un service worker nuevo con su PROPIA caché (ahork-v<ver>) y borra las viejas: nunca se mezclan archivos.
   - Juego (index.html): primero la red; si no hay internet (o tarda > 6 s), la copia de ESTA versión.
   - Iconos, manifiesto y fuentes: de la caché de esta versión (se rellenan al instalar).
   - Supabase (cuentas, online, ranking, funciones), WebSockets, POST y peticiones con Range NUNCA pasan por aquí.
   - Avisa a las pestañas abiertas cuando hay versión nueva lista ({type:'ak-sw', ver}).
   - Avisos push de actualización. */
const VER = new URL(self.location.href).searchParams.get('v') || 'dev';
const CACHE = 'ahork-v' + VER;
const PREFIX = 'ahork-';
const SHELL = ['./', 'manifest.webmanifest', 'icon-192.png', 'icon-512.png', 'icon-maskable.png', 'apple-touch-icon.png'];
const FONTS = /^https:\/\/fonts\.(googleapis|gstatic)\.com\//;
const NEVER = /(^|\.)supabase\.(co|in|net)$|(^|\.)supabase\.com$/;
const NAV_MS = 6000;

self.addEventListener('install', e => {
  // cache:'reload' salta la caché HTTP del navegador: la copia guardada es la de esta subida, no una antigua
  e.waitUntil(caches.open(CACHE)
    .then(c => Promise.all(SHELL.map(u => fetch(new Request(u, { cache: 'reload' }))
      .then(r => { if (r.ok && r.type === 'basic') return c.put(u, r); }).catch(() => { }))))
    .then(() => self.skipWaiting()));
});

self.addEventListener('activate', e => {
  e.waitUntil((async () => {
    const ks = await caches.keys();
    await Promise.all(ks.filter(k => k.startsWith(PREFIX) && k !== CACHE).map(k => caches.delete(k)));
    if (self.registration.navigationPreload) { try { await self.registration.navigationPreload.enable(); } catch (_) { } }
    await self.clients.claim();
    const list = await self.clients.matchAll({ type: 'window', includeUncontrolled: true });
    for (const c of list) c.postMessage({ type: 'ak-sw', ver: VER });
  })());
});

self.addEventListener('message', e => {
  if (e.data && e.data.type === 'ak-sw-ver' && e.source) e.source.postMessage({ type: 'ak-sw', ver: VER, ask: true });
});

function timeout(p, ms) {
  return new Promise((ok, ko) => { const t = setTimeout(() => ko(new Error('timeout')), ms); p.then(r => { clearTimeout(t); ok(r); }, x => { clearTimeout(t); ko(x); }); });
}
function keep(key, res) {
  if (res && res.ok && res.type === 'basic' && !res.redirected) { const cp = res.clone(); caches.open(CACHE).then(c => c.put(key, cp)).catch(() => { }); }
  return res;
}

self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET' || req.headers.has('range')) return;
  const url = new URL(req.url);
  if (url.protocol !== 'https:' && url.protocol !== 'http:') return;
  if (NEVER.test(url.hostname)) return;                 // Supabase: siempre directo a la red
  if (url.origin === self.location.origin) {
    if (/\/sw\.js$/.test(url.pathname)) return;
    const page = req.mode === 'navigate' || /\/(index\.html)?$/.test(url.pathname);
    if (page) {
      e.respondWith((async () => {
        try {
          // la precarga de navegación (si existe) o la red, con el mismo límite de tiempo
          const res = await timeout(Promise.resolve(e.preloadResponse).then(p => p || fetch(req, { cache: 'no-store' })), NAV_MS);
          return keep('./', res);
        } catch (_) {
          const c = await caches.open(CACHE);
          return (await c.match('./')) || (await c.match(req, { ignoreSearch: true })) || fetch(req);
        }
      })());
      return;
    }
    // paquetes de dibujos: llevan huella en el nombre, así que valen entre versiones (solo se baja lo que cambia)
    const pk = /\/sprites\/(\w+)\.[0-9a-f]{8}\.(pak|json)$/.exec(url.pathname);
    if (pk) {
      e.respondWith(caches.open('akpak').then(c => c.match(url.pathname).then(r => r || fetch(req).then(res => {
        if (res && res.ok && res.type === 'basic') {
          const cp = res.clone();
          e.waitUntil(c.keys().then(ks => Promise.all(ks.filter(k => new URL(k.url).pathname.split('/').pop().split('.')[0] === pk[1]).map(k => c.delete(k))))
            .then(() => c.put(url.pathname, cp)).catch(() => { }));
        }
        return res;
      }))));
      return;
    }
    // archivos estáticos: de la caché de ESTA versión; si no están, red (y se guardan en esta versión)
    e.respondWith(caches.open(CACHE).then(c => c.match(req, { ignoreSearch: true }))
      .then(r => r || fetch(req).then(res => keep(req, res))));
    return;
  }
  if (FONTS.test(req.url)) {
    e.respondWith(caches.match(req).then(r => r || fetch(req).then(res => {
      if (res && (res.ok || res.type === 'opaque')) { const cp = res.clone(); caches.open(CACHE).then(c => c.put(req, cp)).catch(() => { }); }
      return res;
    })));
  }
  // cualquier otra cosa de fuera: sin tocar
});

self.addEventListener('push', e => {
  let d = {};
  try { d = e.data ? e.data.json() : {}; } catch (_) { d = { body: e.data ? e.data.text() : '' }; }
  e.waitUntil(self.registration.showNotification(d.title || 'Ahor-K Fighters', {
    body: d.body || '¡Nueva actualización de vuestro juego fav (menos el de Diego)! 🥺💖',
    icon: 'icon-192.png', badge: 'icon-192.png', tag: d.tag || 'ahork-update', renotify: true,
    data: { url: d.url || './', ver: d.ver || 0 }
  }));
  // un aviso de versión nueva: buscar el service worker nuevo ya, así al abrir la app está listo
  if (d.ver) e.waitUntil(self.registration.update().catch(() => { }));
});

self.addEventListener('notificationclick', e => {
  e.notification.close();
  const url = (e.notification.data && e.notification.data.url) || './';
  e.waitUntil(self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then(list => {
    for (const c of list) if ('focus' in c) { c.postMessage({ type: 'ak-sw-open', ver: (e.notification.data || {}).ver || 0 }); return c.focus(); }
    return self.clients.openWindow(url);
  }));
});
