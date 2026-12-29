const version = "pocketjam-v10";
self.addEventListener("install", (event) =>
  event.waitUntil(
    (async () => {
      const cache = await caches.open(version);
      const html = await fetch("/", { cache: "reload" });
      if (!html.ok) throw Error("Página indisponível");
      const content = await html.clone().text();
      const assets = [
        ...content.matchAll(/(?:src|href)="(\/_next\/static\/[^"]+)"/g),
      ].map((m) => m[1]);
      await cache.addAll([
        ...new Set([
          ...assets,
          "/hits.wav",
          "/180.png",
          "/192.png",
          "/512.png",
          "/manifest.webmanifest",
        ]),
      ]);
      await cache.put("/", html);
      await self.skipWaiting();
    })(),
  ),
);
self.addEventListener("activate", (event) =>
  event.waitUntil(
    (async () => {
      for (const key of await caches.keys())
        if (
          (key.startsWith("pocketjam-") ||
            key === "tom-e-pulso-v1" ||
            key === "tom-e-pulso-v2") &&
          key !== version
        )
          await caches.delete(key);
      await self.clients.claim();
    })(),
  ),
);
self.addEventListener("fetch", (event) => {
  const req = event.request,
    url = new URL(req.url);
  if (url.origin !== location.origin || req.method !== "GET") return;
  if (req.mode === "navigate" && url.pathname === "/") {
    event.respondWith(fetch(req).catch(() => caches.match("/")));
  } else if (
    url.pathname.startsWith("/_next/static/") ||
    /\.(wav|png|webmanifest)$/.test(url.pathname)
  ) {
    event.respondWith(
      (async () => {
        const cache = await caches.open(version);
        const cached = await cache.match(req);
        if (cached) return cached;
        const res = await fetch(req);
        if (res.ok) await cache.put(req, res.clone());
        return res;
      })(),
    );
  }
});
