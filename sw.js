// DSA Revisit offline cache. Change VERSION whenever you upload new files, so phones pick them up.
var VERSION = 'dsa-revisit-1.0.1-lic1';
var FILES = ['./', 'index.html', 'license.js', 'core.js', 'app.js', 'manifest.webmanifest', 'icons/icon-180.png', 'icons/icon-192.png', 'icons/icon-512.png', 'icons/icon-32.png', 'icons/icon-maskable-512.png'];

self.addEventListener('install', function (e) {
  e.waitUntil(caches.open(VERSION).then(function (c) { return c.addAll(FILES); }).then(function () { return self.skipWaiting(); }));
});
// Only clears this app's own old caches, so other apps on the same github.io address keep working offline.
self.addEventListener('activate', function (e) {
  e.waitUntil(caches.keys().then(function (keys) {
    return Promise.all(keys.filter(function (k) { return k.indexOf('dsa-revisit-') === 0 && k !== VERSION; }).map(function (k) { return caches.delete(k); }));
  }).then(function () { return self.clients.claim(); }));
});
// Network first for the page and scripts (so updates arrive), cache first for icons. Falls back to the cache offline.
self.addEventListener('fetch', function (e) {
  var req = e.request;
  if (req.method !== 'GET' || new URL(req.url).origin !== location.origin) return;
  var path = new URL(req.url).pathname;
  if (req.mode === 'navigate' || /\.(js|html|webmanifest)$/.test(path)) {
    e.respondWith(caches.open(VERSION).then(function (c) {
      return fetch(req).then(function (r) {
        if (r && r.ok) c.put(req.mode === 'navigate' ? 'index.html' : req, r.clone());
        return r;
      }).catch(function () { return c.match(req.mode === 'navigate' ? 'index.html' : req, { ignoreSearch: true }); });
    }));
    return;
  }
  e.respondWith(caches.match(req).then(function (hit) { return hit || fetch(req); }));
});
