/* Push notifications only: this worker caches nothing and never serves the app. */
importScripts("https://www.gstatic.com/firebasejs/10.12.0/firebase-app-compat.js");
importScripts("https://www.gstatic.com/firebasejs/10.12.0/firebase-messaging-compat.js");

firebase.initializeApp(Object.fromEntries(new URL(self.location).searchParams));

firebase.messaging().onBackgroundMessage((payload) => {
  const data = payload.data || {};
  const path = typeof data.path === "string" && data.path.startsWith("/") && !data.path.startsWith("//") ? data.path : "/notifications";
  return self.registration.showNotification(data.title || "TWO STRANGERS", { body: data.body || "", icon: "/icon-192.png", badge: "/icon-192.png", tag: data.tag, data: { path } });
});

self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  const url = self.location.origin + ((event.notification.data && event.notification.data.path) || "/notifications");
  event.waitUntil(
    self.clients.matchAll({ type: "window", includeUncontrolled: true }).then((windows) => {
      const open = windows.find((client) => "focus" in client);
      return open ? open.navigate(url).then((client) => (client || open).focus()) : self.clients.openWindow(url);
    }),
  );
});
