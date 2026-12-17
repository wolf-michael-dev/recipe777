// =========================================
// Recipe777 – Service Worker (PWA)
// =========================================
// Macht die Seite installierbar und offline nutzbar:
//   - Seiten (HTML):            zuerst Netz, offline aus dem Cache, sonst offline.html
//   - CSS/JS/Bilder der Seite:  sofort aus dem Cache, im Hintergrund aktualisieren
//   - Rezepte von der API:      zuerst Netz, offline die zuletzt geladene Version
// Nichts mit Anmeldung (Authorization-Header), keine POST/PUT/DELETE, kein Admin.
//
// Bei grundlegenden Änderungen VERSION erhöhen – alte Caches werden dann gelöscht.
// Normale Änderungen an CSS/JS kommen auch ohne neue Version an (beim
// übernächsten Öffnen), Seiten sofort.
const VERSION = "v16"; // v16: mehr Empfehlungen auf dem Desktop
const STATIC = `recipe777-static-${VERSION}`;
const PAGES = `recipe777-pages-${VERSION}`;
const API = `recipe777-api-${VERSION}`;
const MAX_API_ENTRIES = 300;

const PRECACHE = [
  "./",
  "./offline.html",
  "./css/style.css",
  "./css/navbar.css",
  "./js/config.js",
  "./js/theme.js",
  "./js/i18n.js",
  "./js/navbar.js",
  "./navbar.tpl",
  "./favicon.svg",
  "./icons/icon-192.png",
];

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches
      .open(STATIC)
      .then((cache) => cache.addAll(PRECACHE))
      .then(() => self.skipWaiting()),
  );
});

self.addEventListener("activate", (event) => {
  const keep = [STATIC, PAGES, API];
  event.waitUntil(
    caches
      .keys()
      .then((keys) => Promise.all(keys.filter((k) => k.startsWith("recipe777-") && !keep.includes(k)).map((k) => caches.delete(k))))
      .then(() => self.clients.claim()),
  );
});

// Rezepte, Kategorien, Tags und Bilder vom Backend – alles andere geht ungecacht durch
const API_CACHEABLE = /\/(api\/(recipes(\/[^/]+)?|recipes\/random|categories|tags)|uploads\/[^/]+)$/;
const API_NEVER = /\/api\/(admin|login|auth|moderation|users|translate|stats)/;

self.addEventListener("fetch", (event) => {
  const req = event.request;
  if (req.method !== "GET" || req.headers.has("Authorization")) return;
  const url = new URL(req.url);

  if (url.origin === self.location.origin) {
    if (req.mode === "navigate") return event.respondWith(page(req));
    if (url.pathname.endsWith("/sw.js")) return;
    return event.respondWith(staleWhileRevalidate(req, STATIC));
  }

  if (API_CACHEABLE.test(url.pathname) && !API_NEVER.test(url.pathname)) {
    event.respondWith(networkFirst(req, API));
  }
});

async function page(req) {
  const cache = await caches.open(PAGES);
  try {
    const res = await fetch(req);
    if (res.ok) cache.put(req, res.clone());
    return res;
  } catch (err) {
    return (
      (await cache.match(req, { ignoreSearch: false })) ||
      (await cache.match(req, { ignoreSearch: true })) ||
      (await caches.match("./offline.html", { cacheName: STATIC })) ||
      Response.error()
    );
  }
}

async function staleWhileRevalidate(req, cacheName) {
  const cache = await caches.open(cacheName);
  const cached = await cache.match(req);
  const update = fetch(req)
    .then((res) => {
      if (res.ok) cache.put(req, res.clone());
      return res;
    })
    .catch(() => cached);
  return cached || update;
}

async function networkFirst(req, cacheName) {
  const cache = await caches.open(cacheName);
  try {
    const res = await fetch(req);
    if (res.ok) {
      await cache.put(req, res.clone());
      trim(cache);
    }
    return res;
  } catch (err) {
    const cached = await cache.match(req);
    if (cached) return cached;
    throw err;
  }
}

// Ältere Einträge löschen, damit der Cache nicht endlos wächst
async function trim(cache) {
  const keys = await cache.keys();
  for (let i = 0; i < keys.length - MAX_API_ENTRIES; i++) await cache.delete(keys[i]);
}
