/// <reference lib="webworker" />
/* eslint-disable no-undef */

importScripts(
  "https://www.gstatic.com/firebasejs/10.3.1/firebase-app-compat.js",
);
importScripts(
  "https://www.gstatic.com/firebasejs/10.3.1/firebase-messaging-compat.js",
);

let isMessagingInitialized = false;

function isValidFirebaseConfig(config) {
  return Boolean(
    config &&
      typeof config.apiKey === "string" &&
      config.apiKey.trim() &&
      typeof config.projectId === "string" &&
      config.projectId.trim() &&
      typeof config.messagingSenderId === "string" &&
      config.messagingSenderId.trim() &&
      typeof config.appId === "string" &&
      config.appId.trim(),
  );
}

function initializeFirebaseMessaging(config) {
  if (isMessagingInitialized || !isValidFirebaseConfig(config)) {
    return;
  }

  try {
    if (!firebase.apps.length) {
      firebase.initializeApp({
        apiKey: config.apiKey,
        authDomain: config.authDomain,
        projectId: config.projectId,
        storageBucket: config.storageBucket,
        messagingSenderId: config.messagingSenderId,
        appId: config.appId,
      });
    }

    const messaging = firebase.messaging();
    messaging.onBackgroundMessage((payload) => {
      const notificationTitle =
        payload?.notification?.title || "Tayyar Notification";
      const notificationOptions = {
        body: payload?.notification?.body || "",
        icon: "/192.png",
        data: payload?.data || {},
      };

      self.registration.showNotification(
        notificationTitle,
        notificationOptions,
      );
    });

    isMessagingInitialized = true;
  } catch {
    // Ignore invalid runtime configuration
  }
}

function getSafeSameOriginUrl(rawUrl) {
  if (typeof rawUrl !== "string" || !rawUrl.trim()) {
    return null;
  }

  try {
    const resolved = new URL(rawUrl, self.location.origin);
    if (
      resolved.origin === self.location.origin &&
      (resolved.protocol === "https:" || resolved.protocol === "http:")
    ) {
      return resolved.href;
    }
    return null;
  } catch {
    return null;
  }
}

try {
  const swUrl = new URL(self.location.href);
  const configParam = swUrl.searchParams.get("firebaseConfig");
  if (configParam) {
    initializeFirebaseMessaging(JSON.parse(configParam));
  }
} catch {
  // Config can also be provided via postMessage after activation
}

self.addEventListener("message", (event) => {
  if (event.data?.type === "INIT_FIREBASE") {
    initializeFirebaseMessaging(event.data.config);
  }
});

self.addEventListener("notificationclick", (event) => {
  event.notification.close();

  const targetUrl =
    getSafeSameOriginUrl(event.notification.data?.redirectUrl) ||
    `${self.location.origin}/`;

  event.waitUntil(
    clients
      .matchAll({ type: "window", includeUncontrolled: true })
      .then((clientList) => {
        for (const client of clientList) {
          if (client.url === targetUrl && "focus" in client) {
            return client.focus();
          }
        }
        if (clients.openWindow) {
          return clients.openWindow(targetUrl);
        }
        return undefined;
      }),
  );
});