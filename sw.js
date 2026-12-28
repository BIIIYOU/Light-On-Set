/* ═══════════════════════════════════════════════════════════
   Light on set — sw.js : service worker (cache de coquille)
   Stratégie : cache d'abord, réseau en secours, mise à jour
   au prochain chargement quand le cache change.
   ═══════════════════════════════════════════════════════════ */
"use strict";

const CACHE = "lightonset-v76";
const SHELL = [
  "./",
  "./index.html",
  "./css/app.css",
  "./js/data.js",
  "./js/scene.js",
  "./js/sync.js",
  "./js/lighting.js",
  "./js/mannequin.js",
  "./js/meshmannequin.js",
  "./js/mesh/mannequin.glb",
  "./js/render.js",
  "./js/ui.js",
  "./js/main.js",
  "./manifest.webmanifest",
  "./icons/icon-192.png",
  "./icons/icon-512.png",
];

self.addEventListener("install", ev => {
  ev.waitUntil(
    caches.open(CACHE).then(c => c.addAll(SHELL)).then(() => self.skipWaiting())
  );
});

self.addEventListener("activate", ev => {
  ev.waitUntil(
    caches.keys()
      .then(keys => Promise.all(keys.filter(k => k !== CACHE).map(k => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener("fetch", ev => {
  const req = ev.request;
  if (req.method !== "GET") return;
  /* Les scènes sont dans l'URL/JSON local, pas besoin de réseau :
     cache d'abord pour tout, réseau en secours, on remplit le cache. */
  ev.respondWith(
    caches.match(req).then(hit => hit || fetch(req).then(res => {
      if (res.ok && new URL(req.url).origin === location.origin) {
        const copy = res.clone();
        caches.open(CACHE).then(c => c.put(req, copy));
      }
      return res;
    }).catch(() => caches.match("./index.html")))
  );
});