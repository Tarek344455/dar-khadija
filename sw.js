const CACHE_NAME = "dar-khadija-20261204033952";
const PRECACHE = [
  "./index.html",
  "./about.html",
  "./programs.html",
  "./curriculum.html",
  "./teachers.html",
  "./schedule.html",
  "./register.html",
  "./portal.html",
  "./contact.html",
  "./faq.html",
  "./privacy.html",
  "./404.html",
  "./offline.html",
  "./manifest.webmanifest",
  "./assets/css/styles.css",
  "./assets/css/pages.css",
  "./assets/fonts/fonts.css",
  "./assets/js/theme-init.js",
  "./assets/js/config.js",
  "./assets/js/data.js",
  "./assets/js/app.js",
  "./assets/js/register.js",
  "./assets/js/portal.js",
  "./assets/js/contact.js",
  "./assets/img/logo-mark.svg",
  "./assets/img/favicon.svg",
  "./assets/img/pattern.svg",
  "./assets/img/ornament.svg",
  "./assets/fonts/Amiri-400-arabic.woff2",
  "./assets/fonts/Amiri-700-arabic.woff2",
  "./assets/fonts/Tajawal-400-arabic.woff2",
  "./assets/fonts/Tajawal-500-arabic.woff2",
  "./assets/fonts/Tajawal-700-arabic.woff2",
  "./assets/fonts/Tajawal-800-arabic.woff2"
];

self.addEventListener("install", function (event) {
  event.waitUntil(
    caches.open(CACHE_NAME)
      .then(function (cache) { return cache.addAll(PRECACHE); })
      .then(function () { return self.skipWaiting(); })
  );
});

self.addEventListener("activate", function (event) {
  event.waitUntil(
    caches.keys()
      .then(function (keys) {
        return Promise.all(keys.filter(function (key) {
          return key !== CACHE_NAME;
        }).map(function (key) {
          return caches.delete(key);
        }));
      })
      .then(function () { return self.clients.claim(); })
  );
});

function cachePut(request, response) {
  if (response && response.status === 200 && response.type === "basic") {
    const copy = response.clone();
    caches.open(CACHE_NAME).then(function (cache) { cache.put(request, copy); });
  }
  return response;
}

self.addEventListener("fetch", function (event) {
  const request = event.request;
  if (request.method !== "GET") return;
  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;
  if (url.pathname.indexOf("/api/") === 0) return;
  if (url.pathname.endsWith("/admin.html")) return;

  if (request.mode === "navigate") {
    event.respondWith(
      fetch(request)
        .then(function (response) {
          cachePut(request, response);
          return response;
        })
        .catch(function () {
          return caches.match(request).then(function (hit) {
            return hit || caches.match(new URL("offline.html", self.location.href).href);
          });
        })
    );
    return;
  }

  event.respondWith(
    caches.match(request).then(function (hit) {
      const network = fetch(request)
        .then(function (response) { return cachePut(request, response); })
        .catch(function () { return hit; });
      return hit || network;
    })
  );
});
