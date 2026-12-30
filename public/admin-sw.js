/* Yaqeen Founder app service worker. Scope: /admin/. It never caches API responses or admin data (everything private stays live and authenticated);
   it only keeps the icons and shows a plain offline page when there is no connection. */
const CACHE = "yaqeen-founder-v2";
const OFFLINE = "<!doctype html><meta charset=utf-8><meta name=viewport content='width=device-width,initial-scale=1'><title>Offline</title><body style='margin:0;background:#0D0D0D;color:#E7DDC8;font-family:-apple-system,Inter,sans-serif;display:grid;place-items:center;min-height:100vh;text-align:center'><div><h1 style='font-weight:500;letter-spacing:-.04em'>You are offline.</h1><p style='color:#a9a291'>Reconnect to see your content and approvals.</p></div>";
self.addEventListener("install", (e) => { e.waitUntil(caches.open(CACHE).then((c) => c.addAll(["/pwa/icon-192.png", "/pwa/icon-512.png"])).then(() => self.skipWaiting())); });
self.addEventListener("activate", (e) => { e.waitUntil(caches.keys().then((ks) => Promise.all(ks.filter((k) => k !== CACHE).map((k) => caches.delete(k)))).then(() => self.clients.claim())); });
self.addEventListener("fetch", (e) => {
  const r = e.request; if (r.method !== "GET") return; const u = new URL(r.url);
  if (u.origin === location.origin && u.pathname.startsWith("/pwa/")) { e.respondWith(caches.match(r).then((m) => m || fetch(r))); return; }
  if (r.mode === "navigate") e.respondWith(fetch(r).catch(() => new Response(OFFLINE, { headers: { "Content-Type": "text/html; charset=utf-8" } })));
});

self.addEventListener("push", (e) => {
  let d = { title: "Yaqeen", body: "Open the app.", url: "/admin/growth" };
  try { d = { ...d, ...e.data.json() }; } catch (_) {}
  e.waitUntil(self.registration.showNotification(d.title, { body: d.body, icon: "/pwa/icon-192.png", badge: "/pwa/icon-192.png", data: { url: d.url } }));
});
self.addEventListener("notificationclick", (e) => {
  e.notification.close(); const url = (e.notification.data && e.notification.data.url) || "/admin/growth";
  e.waitUntil(self.clients.matchAll({ type: "window", includeUncontrolled: true }).then((cs) => { for (const c of cs) if (c.url.includes("/admin")) { c.navigate(url); return c.focus(); } return self.clients.openWindow(url); }));
});
