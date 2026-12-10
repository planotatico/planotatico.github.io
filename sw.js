// Plano Tático: service worker só para os lembretes (não guarda cache do site)
self.addEventListener("install", () => self.skipWaiting());
self.addEventListener("activate", e => e.waitUntil(self.clients.claim()));
self.addEventListener("push", e => {
  let m = {}; try { m = e.data ? e.data.json() : {}; } catch (x) { m = { t: "Plano Tático", b: e.data ? e.data.text() : "" }; }
  e.waitUntil(self.registration.showNotification(m.t || "Plano Tático", { body: m.b || "Hora de estudar.", icon: "icon-192.png", badge: "icon-192.png", tag: "plano-dia", renotify: true, data: { u: m.u || "./" } }));
});
self.addEventListener("notificationclick", e => {
  e.notification.close();
  const u = (e.notification.data && e.notification.data.u) || "./";
  e.waitUntil(self.clients.matchAll({ type: "window", includeUncontrolled: true }).then(l => { for (const c of l) if ("focus" in c) return c.focus(); return self.clients.openWindow(u); }));
});
