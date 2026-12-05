const CACHE_NAME = "tiknation-active-shell-v19";
const APP_SCOPE = new URL("./", self.location.href);
const APP_HOME = new URL("./index.html", self.location.href).href;
const APP_ICON = new URL("../next-rebuild/icon-192.svg", self.location.href).href;
const SHELL = [
  APP_HOME,
  new URL("./live-worlds.html", self.location.href).href,
  new URL("./notification-preferences.html", self.location.href).href,
  new URL("./manifest.webmanifest", self.location.href).href,
  APP_ICON,
  new URL("../next-rebuild/icon-512.svg", self.location.href).href
];

self.addEventListener("install", event => {
  event.waitUntil((async () => {
    const cache = await caches.open(CACHE_NAME);
    await cache.addAll(SHELL);
    await self.skipWaiting();
  })());
});

self.addEventListener("activate", event => {
  event.waitUntil((async () => {
    const keys = await caches.keys();
    await Promise.all(keys.filter(key => key.startsWith("tiknation-active-") && key !== CACHE_NAME).map(key => caches.delete(key)));
    await self.clients.claim();
  })());
});

self.addEventListener("fetch", event => {
  const request = event.request;
  const url = new URL(request.url);
  if (request.method !== "GET" || url.origin !== self.location.origin || !url.pathname.startsWith(APP_SCOPE.pathname)) return;

  if (request.mode === "navigate") {
    event.respondWith((async () => {
      const cache = await caches.open(CACHE_NAME);
      try {
        const response = await fetch(request, { cache: "no-store" });
        if (response && response.ok) await cache.put(request, response.clone());
        return response;
      } catch (_) {
        return (await cache.match(request)) || (await cache.match(APP_HOME)) || Response.error();
      }
    })());
    return;
  }

  event.respondWith((async () => {
    const cache = await caches.open(CACHE_NAME);
    const cached = await cache.match(request);
    if (cached) return cached;
    try {
      const response = await fetch(request);
      if (response && response.ok) await cache.put(request, response.clone());
      return response;
    } catch (_) {
      return Response.error();
    }
  })());
});

self.addEventListener("push", event => {
  let payload = {};
  try { payload = event.data ? event.data.json() : {}; }
  catch (_) { payload = { body: event.data ? event.data.text() : "" }; }

  const title = typeof payload.title === "string" && payload.title.trim()
    ? payload.title.trim().slice(0, 80) : "TikNation";
  const body = typeof payload.body === "string"
    ? payload.body.trim().slice(0, 180) : "You have a new update.";

  let target = APP_HOME;
  try {
    const candidate = new URL(typeof payload.url === "string" ? payload.url : APP_HOME, self.location.origin);
    if (candidate.origin === self.location.origin && candidate.pathname.startsWith(APP_SCOPE.pathname)) {
      target = candidate.href;
    }
  } catch (_) {}

  event.waitUntil(self.registration.showNotification(title, {
    body,
    icon: APP_ICON,
    badge: APP_ICON,
    tag: typeof payload.tag === "string" ? payload.tag.slice(0, 100) : "tiknation-update",
    renotify: false,
    data: { url: target }
  }));
});

self.addEventListener("notificationclick", event => {
  event.notification.close();
  let target = APP_HOME;
  try {
    const candidate = new URL(event.notification.data?.url || APP_HOME, self.location.origin);
    if (candidate.origin === self.location.origin && candidate.pathname.startsWith(APP_SCOPE.pathname)) target = candidate.href;
  } catch (_) {}

  event.waitUntil((async () => {
    const windows = await self.clients.matchAll({ type: "window", includeUncontrolled: true });
    for (const client of windows) {
      const clientUrl = new URL(client.url);
      if (clientUrl.origin === self.location.origin && clientUrl.pathname.startsWith(APP_SCOPE.pathname)) {
        if ("navigate" in client) await client.navigate(target);
        return client.focus();
      }
    }
    return self.clients.openWindow(target);
  })());
});
