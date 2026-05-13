// East Palette — Service Worker
var CACHE_NAME = 'east-palette-v1';
var ASSETS = [
  './', 'index.html', 'app.css', 'app.js', 'color-engine.js',
  'harmony-engine.js', 'data.js', 'manifest.json',
  'icons/icon-192.png', 'icons/icon-512.png',
  'https://cdnjs.cloudflare.com/ajax/libs/chroma-js/2.4.2/chroma.min.js'
];

self.addEventListener('install', function (e) {
  e.waitUntil(caches.open(CACHE_NAME).then(function (c) {
    return c.addAll(ASSETS).catch(function () {});
  }));
  self.skipWaiting();
});

self.addEventListener('activate', function (e) {
  e.waitUntil(caches.keys().then(function (keys) {
    return Promise.all(keys.filter(function (k) { return k !== CACHE_NAME; }).map(function (k) { return caches.delete(k); }));
  }));
  self.clients.claim();
});

self.addEventListener('fetch', function (e) {
  if (e.request.method !== 'GET') return;
  e.respondWith(caches.match(e.request).then(function (cached) {
    if (cached) return cached;
    return fetch(e.request).then(function (r) {
      if (!r || r.status !== 200) return r;
      var clone = r.clone();
      caches.open(CACHE_NAME).then(function (c) { c.put(e.request, clone); });
      return r;
    }).catch(function () {
      if (e.request.mode === 'navigate') return caches.match('index.html');
    });
  }));
});
