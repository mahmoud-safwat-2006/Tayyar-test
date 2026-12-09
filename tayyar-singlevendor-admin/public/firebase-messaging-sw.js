/* eslint-disable no-undef */
importScripts(
  'https://www.gstatic.com/firebasejs/10.13.2/firebase-app-compat.js'
);
importScripts(
  'https://www.gstatic.com/firebasejs/10.13.2/firebase-messaging-compat.js'
);

let messagingInitialized = false;

function extractFirebaseConfigFromUrl() {
  try {
    const params = new URL(self.location.href).searchParams;
    const apiKey = params.get('apiKey');
    const authDomain = params.get('authDomain');
    const projectId = params.get('projectId');
    const storageBucket = params.get('storageBucket');
    const messagingSenderId = params.get('messagingSenderId');
    const appId = params.get('appId');
    const measurementId = params.get('measurementId');

    if (!apiKey || !projectId || !messagingSenderId || !appId) {
      return null;
    }

    return {
      apiKey,
      ...(authDomain ? { authDomain } : {}),
      projectId,
      ...(storageBucket ? { storageBucket } : {}),
      messagingSenderId,
      appId,
      ...(measurementId ? { measurementId } : {}),
    };
  } catch {
    return null;
  }
}

function sanitizeRedirectUrl(rawUrl) {
  try {
    const parsed = new URL(rawUrl || '/', self.location.origin);
    if (parsed.origin !== self.location.origin) {
      return '/';
    }
    return parsed.pathname + parsed.search + parsed.hash;
  } catch {
    return '/';
  }
}

function initializeFirebaseMessaging(config) {
  if (messagingInitialized || !config) return;
  if (
    !config.apiKey ||
    !config.projectId ||
    !config.messagingSenderId ||
    !config.appId
  ) {
    return;
  }

  try {
    if (!firebase.apps.length) {
      firebase.initializeApp(config);
    }

    const messaging = firebase.messaging();
    messaging.onBackgroundMessage((payload) => {
      const data = payload?.data || {};
      const notification = payload?.notification || {};

      const title = data.title || notification.title;
      const body = data.body || notification.body;

      if (!title || !body) {
        return;
      }

      const redirectUrl = sanitizeRedirectUrl(data.redirectUrl);
      const tag =
        typeof data.tag === 'string' && data.tag.trim()
          ? data.tag.trim()
          : 'tayyar-singlevendor-notification';

      const notificationOptions = {
        body,
        icon: '/favicon.png',
        badge: '/favicon.png',
        requireInteraction: true,
        vibrate: [200, 100, 200],
        tag,
        data: { redirectUrl },
        actions: [{ action: 'open', title: 'View Details' }],
      };

      return self.registration.showNotification(title, notificationOptions);
    });

    messagingInitialized = true;
  } catch {
    // Ignore initialization errors when Firebase config is unavailable
  }
}

initializeFirebaseMessaging(extractFirebaseConfigFromUrl());

self.addEventListener('message', (event) => {
  if (event.data?.type === 'INIT_FIREBASE' && event.data?.config) {
    initializeFirebaseMessaging(event.data.config);
  }
});

self.addEventListener('notificationclick', (event) => {
  event.notification.close();

  const targetUrl = sanitizeRedirectUrl(event.notification.data?.redirectUrl);
  const fullTargetUrl = new URL(targetUrl, self.location.origin).href;

  event.waitUntil(
    clients
      .matchAll({ type: 'window', includeUncontrolled: true })
      .then((windowClients) => {
        for (const client of windowClients) {
          if (
            client.url.startsWith(self.location.origin) &&
            'focus' in client
          ) {
            if ('navigate' in client && client.url !== fullTargetUrl) {
              return client.navigate(fullTargetUrl).then((navigatedClient) => {
                return navigatedClient
                  ? navigatedClient.focus()
                  : client.focus();
              });
            }
            return client.focus();
          }
        }
        return clients.openWindow(targetUrl);
      })
  );
});