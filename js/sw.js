var CACHE = 'tli-v25';
var ASSETS = [
  './',
  './index.html',
  './style.css',
  './manifest.json',
  './icon-192.png',
  './icon-512.png',
  'https://cdnjs.cloudflare.com/ajax/libs/three.js/r128/three.min.js',
  'https://unpkg.com/peerjs@1.5.4/dist/peerjs.min.js',
  './js/settings.js',
  './js/main.js',
  './js/chunks.js',
  './js/places.js',
  './js/zombies.js',
  './js/fish.js',
  './js/story.js',
  './js/rocks.js',
  './js/npc.js',
  './js/forge.js',
  './js/fishing.js',
  './js/mpstory.js',
  './js/net.js',
  './js/radio.js',
  './js/shotgun.js',
  './js/game.js',
  './js/loading.js',
  './js/menu.js'
];

self.addEventListener('install', function (e) {
  e.waitUntil(
    caches.open(CACHE).then(function (c) {
      return Promise.all(
        ASSETS.map(function (url) {
          return c.add(url).catch(function () {});
        })
      );
    })
  );
  self.skipWaiting();
});

self.addEventListener('activate', function (e) {
  e.waitUntil(
    caches.keys().then(function (keys) {
      return Promise.all(
        keys.filter(function (k) { return k !== CACHE; }).map(function (k) { return caches.delete(k); })
      );
    })
  );
  self.clients.claim();
});

self.addEventListener('fetch', function (e) {
  if (e.request.method !== 'GET') return;
  var url = new URL(e.request.url);
  if (url.origin === self.location.origin) {
    // Online: ambil versi terbaru lalu simpan ke cache. Offline: ambil dari cache.
    e.respondWith(
      fetch(e.request).then(function (res) {
        if (res && res.status === 200) {
          var copy = res.clone();
          caches.open(CACHE).then(function (c) { c.put(e.request, copy); });
        }
        return res;
      }).catch(function () {
        return caches.match(e.request, { ignoreSearch: true }).then(function (r) {
          return r || caches.match('./index.html');
        });
      })
    );
  } else {
    // CDN (Three.js / font / PeerJS): pakai cache dulu, kalau belum ada ambil dari jaringan lalu simpan.
    e.respondWith(
      caches.match(e.request).then(function (res) {
        return res || fetch(e.request).then(function (netRes) {
          if (netRes && netRes.status === 200) {
            var copy = netRes.clone();
            caches.open(CACHE).then(function (c) { c.put(e.request, copy); });
          }
          return netRes;
        });
      })
    );
  }
});
