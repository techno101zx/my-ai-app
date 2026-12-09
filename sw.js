/* MY AI service worker: offline shell + the app copy served by the MY AI server. API and AI calls always go to the network. */
const CACHE = 'myai-shell-v15';
const SHELL = ['./', './index.html', './manifest.json'];
const APP = 'https://myai-api.techno101zx.workers.dev/s/index.html';

function keepApp(res) {
  try {
    if (res && res.ok && res.headers.get('X-File-Source') === 'db') {
      var copy = res.clone();
      caches.open(CACHE).then(function (c) { c.put(APP, copy); }).catch(function () {});
    }
  } catch (e) {}
  return res;
}

self.addEventListener('install', function (e) {
  e.waitUntil(
    caches.open(CACHE)
      .then(function (c) {
        return c.addAll(SHELL).then(function () {
          return fetch(APP + '?_=' + Date.now(), { cache: 'no-store' }).then(keepApp).catch(function () {});
        });
      })
      .then(function () { return self.skipWaiting(); })
      .catch(function () {})
  );
});

self.addEventListener('activate', function (e) {
  e.waitUntil(
    caches.keys()
      .then(function (keys) {
        return Promise.all(keys.filter(function (k) { return k !== CACHE; }).map(function (k) { return caches.delete(k); }));
      })
      .then(function () { return self.clients.claim(); })
  );
});

self.addEventListener('fetch', function (e) {
  const req = e.request;
  if (req.method !== 'GET') return;
  let url;
  try { url = new URL(req.url); } catch (err) { return; }

  if (url.origin === 'https://myai-api.techno101zx.workers.dev' && url.pathname === '/s/index.html') {
    e.respondWith(
      fetch(req).then(keepApp).catch(function () {
        return caches.open(CACHE).then(function (c) { return c.match(APP); }).then(function (hit) { return hit || Response.error(); });
      })
    );
    return;
  }

  if (url.origin !== self.location.origin) return;

  if (req.mode === 'navigate' || url.pathname.endsWith('/') || url.pathname.endsWith('/index.html')) {
    e.respondWith(
      fetch(req)
        .then(function (res) {
          const copy = res.clone();
          caches.open(CACHE).then(function (c) { c.put(req, copy); }).catch(function () {});
          return res;
        })
        .catch(function () {
          return caches.match(req).then(function (hit) {
            return hit || caches.match('./index.html');
          });
        })
    );
    return;
  }

  e.respondWith(
    caches.match(req).then(function (hit) {
      if (hit) return hit;
      return fetch(req).then(function (res) {
        if (res && res.ok && (url.pathname.endsWith('.png') || url.pathname.endsWith('.json'))) {
          const copy = res.clone();
          caches.open(CACHE).then(function (c) { c.put(req, copy); }).catch(function () {});
        }
        return res;
      });
    })
  );
});
