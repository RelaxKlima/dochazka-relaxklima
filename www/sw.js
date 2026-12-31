// Service worker: uloží aplikaci do telefonu, aby se otevřela i bez signálu.
// Při každé změně aplikace zvyšte číslo verze.
const VERSION = 'rk-v19';
const SHELL = ['./', 'index.html', 'app.css', 'app.js', 'servis.js', 'servisni-pdf.js', 'kalendar.js', 'config.js', 'manifest.webmanifest',
  'vendor/supabase.js', 'fonts/TitilliumWeb-Regular.ttf', 'fonts/TitilliumWeb-SemiBold.ttf', 'icons/logo-tisk.jpg', 'icons/logo-white.svg', 'icons/icon-192.png', 'icons/icon-512.png', 'icons/apple-touch-icon.png'];

self.addEventListener('install', e => {
  e.waitUntil(caches.open(VERSION).then(c => c.addAll(SHELL.map(u => new Request(u, {cache: 'reload'})))).then(() => self.skipWaiting()));
});
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(keys => Promise.all(keys.filter(k => k !== VERSION).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener('fetch', e => {
  const url = new URL(e.request.url);
  if (e.request.method !== 'GET' || url.origin !== location.origin || url.pathname.includes('/crm/')) return; // Supabase a fonty jdou vždy přímo na síť
  // nejdřív síť (aby byla vždy nejnovější verze), bez signálu uložená kopie
  e.respondWith(
    fetch(e.request, {cache: 'no-cache'}).then(r => {
      if (r.ok) { const copy = r.clone(); caches.open(VERSION).then(c => c.put(e.request, copy)); }
      return r;
    }).catch(() => caches.match(e.request, {ignoreSearch: true}).then(r => r || caches.match('index.html')))
  );
});
