// TGA Fit — service worker mínimo, só para o Android oferecer "Instalar app".
// SEM cache: toda requisição vai direto pra rede (network-only), então nunca
// serve versão antiga do site. Se um dia houver cache, ele nasce aqui.
self.addEventListener("install", () => self.skipWaiting());
self.addEventListener("activate", event => {
  event.waitUntil((async () => {
    const keys = await caches.keys();
    await Promise.all(keys.map(k => caches.delete(k)));
    await self.clients.claim();
  })());
});
self.addEventListener("fetch", event => {
  event.respondWith(fetch(event.request));
});
