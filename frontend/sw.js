// @ts-nocheck
/**
 * sw.js — Cache aset aplikasi dan gunakan shell HTML saat navigasi offline.
 * API selalu ke jaringan dan tidak pernah menyimpan atau mengulang mutasi.
 */
const CACHE_NAME = 'tdf-v9';
const ASSET_URLS = [
  './',
  './index.html',
  './manifest.webmanifest',
  './assets/styles.css',
  './assets/app.js',
  './assets/api.js',
  './assets/auth.js',
  './assets/router.js',
  './assets/utils.js',
  './assets/install-banner.js',
  './assets/views/login.js',
  './assets/views/change-pin.js',
  './assets/views/dashboard.js',
  './assets/views/tasks-bersama.js',
  './assets/views/tasks-pribadi.js',
  './assets/views/task-form.js',
  './assets/views/task-detail.js',
  './assets/views/templates.js',
  './assets/views/achievements.js',
  './assets/views/settings.js',
  './assets/views/users.js',
  './assets/icons/icon-192.png',
  './assets/icons/icon-512.png'
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME)
      .then((cache) => cache.addAll(ASSET_URLS))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(
        keys.filter((key) => key.startsWith('tdf-') && key !== CACHE_NAME)
          .map((key) => caches.delete(key))
      ))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (event) => {
  const url = new URL(event.request.url);
  if (url.origin !== self.location.origin) return;
  if (url.pathname.startsWith('/api/')) {
    event.respondWith(fetch(event.request));
    return;
  }
  if (event.request.method !== 'GET') return;
  event.respondWith((async () => {
    const cache = await caches.open(CACHE_NAME);
    const cached = await cache.match(event.request);
    if (cached) return cached;

    try {
      const response = await fetch(event.request);
      if (response.ok && response.type === 'basic') {
        await cache.put(event.request, response.clone());
      }
      return response;
    } catch (err) {
      if (event.request.mode === 'navigate') {
        const fallback = await cache.match('./index.html');
        if (fallback) return fallback;
      }
      return new Response('', { status: 503, statusText: 'Offline' });
    }
  })());
});

self.addEventListener('push', (event) => {
  let payload = {};
  if (event.data) {
    try {
      payload = event.data.json();
    } catch (err) {
      payload = { body: event.data.text() };
    }
  }

  const title = typeof payload.title === 'string' && payload.title
    ? payload.title
    : 'To Do List Family';
  const url = safeNotificationUrl(payload.url);

  event.waitUntil(self.registration.showNotification(title, {
    body: typeof payload.body === 'string' ? payload.body : '',
    icon: './assets/icons/icon-192.png',
    badge: './assets/icons/icon-192.png',
    data: { url: url },
  }));
});

self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  const destination = event.notification.data && event.notification.data.url
    ? event.notification.data.url
    : '/#/dashboard';
  const url = safeNotificationUrl(destination);

  event.waitUntil(self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then(async (clients) => {
    for (const client of clients) {
      if (new URL(client.url).origin !== self.location.origin) continue;
      if (typeof client.navigate === 'function') await client.navigate(url);
      return client.focus();
    }
    return self.clients.openWindow(url);
  }));
});

function safeNotificationUrl(value) {
  const scopeUrl = new URL(self.registration.scope);
  const fallback = new URL('./#/dashboard', scopeUrl);
  try {
    const route = typeof value === 'string' && value.startsWith('/#')
      ? value.slice(1)
      : value;
    const parsedUrl = new URL(route || fallback.href, scopeUrl);
    if (parsedUrl.origin === scopeUrl.origin &&
        parsedUrl.pathname.startsWith(scopeUrl.pathname)) return parsedUrl.href;
  } catch (err) {
    console.warn('Push notification URL was invalid.', err);
  }
  return fallback.href;
}