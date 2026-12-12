/* ArielMC™ ERP Service Worker — iOS 16.4+ & Android Web Push */
const CACHE_NAME = 'arielmc-erp-v1';

self.addEventListener('install', (event) => {
  event.waitUntil(self.skipWaiting());
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(keys.filter((k) => k !== CACHE_NAME).map((k) => caches.delete(k)))
      )
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (event) => {
  const url = new URL(event.request.url);
  if (event.request.method !== 'GET' || url.pathname.startsWith('/api/')) {
    return;
  }
});

self.addEventListener('push', (event) => {
  let payload = {
    title: 'ArielMC™ ERP',
    body: 'New ERP order or supply chain update.',
    url: '/',
    tag: 'arielmc-erp-alert',
    badgeCount: null,
  };

  if (event.data) {
    try {
      const parsed = event.data.json();
      if (parsed && typeof parsed === 'object') {
        payload = {
          title: typeof parsed.title === 'string' && parsed.title ? parsed.title : payload.title,
          body: typeof parsed.body === 'string' && parsed.body ? parsed.body : payload.body,
          url: typeof parsed.url === 'string' && parsed.url ? parsed.url : payload.url,
          tag: typeof parsed.tag === 'string' && parsed.tag ? parsed.tag : payload.tag,
          badgeCount: typeof parsed.badgeCount === 'number' ? parsed.badgeCount : null,
        };
      }
    } catch {
      const text = event.data.text();
      if (text) payload.body = text;
    }
  }

  const options = {
    body: payload.body,
    icon: '/icons/erp-192.png',
    badge: '/icons/erp-192.png',
    tag: payload.tag,
    renotify: true,
    data: { url: payload.url || '/' },
  };

  const tasks = [self.registration.showNotification(payload.title, options)];
  if (
    typeof payload.badgeCount === 'number' &&
    self.navigator &&
    typeof self.navigator.setAppBadge === 'function'
  ) {
    tasks.push(
      payload.badgeCount > 0
        ? self.navigator.setAppBadge(payload.badgeCount).catch(() => {})
        : self.navigator.clearAppBadge().catch(() => {})
    );
  }

  event.waitUntil(Promise.all(tasks));
});

self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  const targetUrl =
    (event.notification.data && typeof event.notification.data.url === 'string'
      ? event.notification.data.url
      : '/') || '/';

  event.waitUntil(
    self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then((windowClients) => {
      for (const client of windowClients) {
        if ('focus' in client) {
          return client.focus().then(() => {
            if ('navigate' in client && typeof client.navigate === 'function') {
              return client.navigate(targetUrl).catch(() => {});
            }
          });
        }
      }
      if (self.clients.openWindow) {
        return self.clients.openWindow(targetUrl);
      }
    })
  );
});
