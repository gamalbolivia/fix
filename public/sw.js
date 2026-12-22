// Service worker de FixMyCity: caché del cascarón de la app y aviso para vaciar la cola de reportes.
const CACHE = "fix-shell-v1";
const SHELL = ["/", "/manifest.webmanifest", "/icon.svg"];
// Solo páginas públicas se guardan: lo privado (reclamos, panel, avisos) nunca queda en el teléfono por el caché.
const PUBLIC_PAGES = new Set(["/", "/entrar", "/privacidad"]);

self.addEventListener("install", (e) => {
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll(SHELL)));
  self.skipWaiting();
});
self.addEventListener("activate", (e) => {
  e.waitUntil(caches.keys().then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k)))));
  self.clients.claim();
});
self.addEventListener("fetch", (e) => {
  const req = e.request;
  if (req.method !== "GET" || new URL(req.url).pathname.startsWith("/api/")) return;
  e.respondWith(fetch(req).then((res) => {
    if (res.ok && req.mode === "navigate" && PUBLIC_PAGES.has(new URL(req.url).pathname)) { const copy = res.clone(); caches.open(CACHE).then((c) => c.put(req, copy)); }
    return res;
  }).catch(() => (PUBLIC_PAGES.has(new URL(req.url).pathname) ? caches.match(req) : Promise.resolve(undefined)).then((hit) => hit || caches.match("/"))));
});
self.addEventListener("sync", (e) => {
  if (e.tag === "fix-flush") {
    e.waitUntil(self.clients.matchAll().then((cs) => cs.forEach((c) => c.postMessage({ type: "flush" }))));
  }
});
// Aviso en el teléfono cuando cambia un reclamo.
self.addEventListener("push", (e) => {
  let data = {};
  try { data = e.data ? e.data.json() : {}; } catch { /* aviso sin contenido legible */ }
  // Avisa también a la página abierta, para que «Probar aviso» sepa si llegó y si se pudo mostrar.
  const tell = (shown) => self.clients.matchAll({ type: "window", includeUncontrolled: true }).then((cs) => cs.forEach((c) => c.postMessage({ type: "push-received", shown })));
  e.waitUntil(self.registration.showNotification(data.title || "FixMyCity", {
    body: data.body || "Hay novedades en un reclamo.", icon: "/icon-192.png", lang: "es", data: { url: data.url || "/notificaciones" },
  }).then(() => tell(true), () => tell(false)));
});
self.addEventListener("notificationclick", (e) => {
  e.notification.close();
  const url = new URL((e.notification.data && e.notification.data.url) || "/notificaciones", self.location.origin);
  // Solo se abren páginas de FixMyCity.
  e.waitUntil(self.clients.openWindow(url.origin === self.location.origin ? url.href : "/notificaciones"));
});
