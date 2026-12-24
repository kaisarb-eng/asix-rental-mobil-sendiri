// ============================================================================
// ASIX RENTAL MOBIL SENDIRI (ASX-RNT) — Hybrid White-Label v1.0
// File 4 dari 5: sw.js (Service Worker PWA — Strategi Network-First)
//
// - Aset domain sendiri: Network-First (update Vercel langsung tampil).
// - Request ke Google Apps Script / Google Drive: TIDAK PERNAH di-cache
//   agar data Google Sheets, katalog armada, dan booking selalu real-time.
// ============================================================================

const CACHE_NAME = 'asix-rental-pwa-v1';
const PRECACHE_URLS = [
  '/',
  '/manifest.json'
];

self.addEventListener('install', function (event) {
  event.waitUntil(
    caches.open(CACHE_NAME)
      .then(function (cache) {
        return cache.addAll(PRECACHE_URLS).catch(function () {
          // Abaikan jika ada aset opsional yang belum diunggah
        });
      })
      .then(function () {
        return self.skipWaiting();
      })
  );
});

self.addEventListener('activate', function (event) {
  event.waitUntil(
    caches.keys()
      .then(function (keys) {
        return Promise.all(
          keys
            .filter(function (k) { return k !== CACHE_NAME; })
            .map(function (k) { return caches.delete(k); })
        );
      })
      .then(function () {
        return self.clients.claim();
      })
  );
});

self.addEventListener('fetch', function (event) {
  var req = event.request;
  if (req.method !== 'GET') return;

  var url;
  try {
    url = new URL(req.url);
  } catch (e) {
    return;
  }

  // Jangan pernah intercept / cache request ke Google Apps Script & domain eksternal
  if (
    url.origin !== self.location.origin ||
    url.hostname.indexOf('script.google.com') !== -1 ||
    url.hostname.indexOf('script.googleusercontent.com') !== -1 ||
    url.pathname === '/sw.js'
  ) {
    return;
  }

  // Strategi Network-First untuk aset domain sendiri (HTML, manifest, ikon)
  event.respondWith(
    fetch(req)
      .then(function (networkResp) {
        if (networkResp && networkResp.status === 200 && networkResp.type === 'basic') {
          var copy = networkResp.clone();
          caches.open(CACHE_NAME).then(function (cache) {
            cache.put(req, copy);
          }).catch(function () {});
        }
        return networkResp;
      })
      .catch(function () {
        return caches.match(req).then(function (cached) {
          if (cached) return cached;
          if (req.mode === 'navigate') {
            return caches.match('/');
          }
          return new Response('Offline — periksa koneksi internet Anda.', {
            status: 503,
            headers: { 'Content-Type': 'text/plain; charset=utf-8' }
          });
        });
      })
  );
});