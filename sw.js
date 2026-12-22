// Plano Tático: service worker só para as notificações do instrutor (não guarda cache do site)
const CASA = "https://planotatico.github.io/#hoje";
self.addEventListener("install", () => self.skipWaiting());
self.addEventListener("activate", e => e.waitUntil(self.clients.claim()));
self.addEventListener("push", e => {
  let m = {}; try { m = e.data ? e.data.json() : {}; } catch (x) { m = { t: "Plano Tático", b: e.data ? e.data.text() : "" }; }
  e.waitUntil(self.registration.showNotification(m.t || "Plano Tático", { body: m.b || "Hora de estudar.", icon: "icon-192.png", badge: "icon-192.png", tag: m.tag || "plano-dia", renotify: true, vibrate: [120, 60, 120], data: { u: m.u || CASA } }));
});
self.addEventListener("notificationclick", e => {
  e.notification.close();
  const u = (e.notification.data && e.notification.data.u) || CASA;
  e.waitUntil((async () => {
    const l = await self.clients.matchAll({ type: "window", includeUncontrolled: true });
    // app já aberto: traz para a frente e pede a aba Hoje, sem recarregar (não derruba uma revisão em andamento)
    for (const c of l) if (c.url.startsWith(self.registration.scope) && "focus" in c) { try { const f = await c.focus(); (f || c).postMessage({ ir: "hoje" }); return; } catch (x) {} }
    return self.clients.openWindow(u);
  })());
});
