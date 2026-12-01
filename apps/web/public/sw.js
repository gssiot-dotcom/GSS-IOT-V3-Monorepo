/* GSS IoT service worker: shows alarm push notifications. It intentionally has no fetch
 * handler and no offline cache, so it never serves stale application code. */

self.addEventListener("install", () => {
  void self.skipWaiting();
});

self.addEventListener("activate", (event) => {
  event.waitUntil(self.clients.claim());
});

self.addEventListener("push", (event) => {
  let message;
  try {
    message = event.data ? event.data.json() : {};
  } catch {
    message = { body: event.data ? event.data.text() : "" };
  }
  const title = typeof message.title === "string" && message.title ? message.title : "GSS IoT";
  event.waitUntil(
    self.registration.showNotification(title, {
      badge: "/icons/icon-192.png",
      body: typeof message.body === "string" ? message.body : "",
      data: { url: typeof message.url === "string" ? message.url : "/" },
      icon: "/icons/icon-192.png",
      renotify: Boolean(message.tag),
      requireInteraction: true,
      tag: typeof message.tag === "string" ? message.tag : undefined,
      vibrate: [400, 150, 400, 150, 800],
    }),
  );
});

self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  const target = new URL(event.notification.data?.url || "/", self.location.origin);
  if (target.origin !== self.location.origin) return;
  event.waitUntil(
    (async () => {
      const windows = await self.clients.matchAll({ includeUncontrolled: true, type: "window" });
      for (const client of windows) {
        if ("focus" in client) {
          await client.focus();
          if ("navigate" in client) await client.navigate(target.href);
          return;
        }
      }
      await self.clients.openWindow(target.href);
    })(),
  );
});
