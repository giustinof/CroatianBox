const CACHE_NAME = 'croatianbox-pwa-v5';
const OFFLINE_ASSETS = [
  '/',
  '/lesson',
  '/exam',
  '/alphabet',
  '/grammar',
  '/survival',
  '/roleplay',
  '/slang',
  '/vault',
  '/stats',
  '/audio-walk',
  '/podcast',
  '/music',
  '/settings',
  '/widget',
  '/icon.svg',
  '/dubro-happy.svg',
  '/dubro-excited.svg',
  '/dubro-thinking.svg',
  '/dubro-shocked.svg',
  '/dubro-sunglasses.svg',
  '/dubro-angry.svg',
  '/manifest.json',
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => cache.addAll(OFFLINE_ASSETS).catch(() => {}))
  );
  self.skipWaiting();
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(keys.filter((k) => k !== CACHE_NAME).map((k) => caches.delete(k)))
    )
  );
  self.clients.claim();
});

self.addEventListener('fetch', (event) => {
  if (event.request.method !== 'GET') return;
  const url = new URL(event.request.url);
  if (url.pathname.startsWith('/api/')) return;

  event.respondWith(
    fetch(event.request)
      .then((response) => {
        if (response && response.status === 200 && response.type === 'basic') {
          const cloned = response.clone();
          caches.open(CACHE_NAME).then((cache) => cache.put(event.request, cloned));
        }
        return response;
      })
      .catch(() => caches.match(event.request).then((cached) => cached || caches.match('/')))
  );
});

self.addEventListener('message', (event) => {
  const data = event.data || {};

  // Rich Dubro Notification with mood face avatar & CTA action button
  if (data.type === 'SHOW_DUBRO_NOTIFICATION' && data.notification) {
    const n = data.notification;
    self.registration.showNotification(n.title, {
      body: n.body,
      icon: n.icon || '/dubro-angry.svg',
      badge: '/icon.svg',
      image: n.image || undefined,
      tag: n.tag || `dubro-${n.category || 'push'}`,
      renotify: true,
      vibrate: [180, 70, 240],
      actions: [
        {
          action: 'open_target',
          title: n.cta || '🔥 Apri CroatianBox',
        },
      ],
      data: { url: n.url || '/' },
    });
  }

  // Persistent Xiaomi HyperOS Lockscreen / Shade Streak Widget Bar
  if (data.type === 'UPDATE_PINNED_STREAK_BAR') {
    const streak = data.streak || 1;
    const todayMins = data.todayMins || 0;
    const doneToday = todayMins >= 5;
    const icon = doneToday ? '/dubro-sunglasses.svg' : '/dubro-angry.svg';
    const title = doneToday
      ? `🔥 ${streak} Giorni di Streak — Salva per oggi! (${todayMins}/35m)`
      : `⚠️ Streak di ${streak} Giorni a Rischio! (${todayMins}/35m oggi)`;
    const body = doneToday
      ? 'Dubro è fiero di te, majstore! Tocca per fare altri XP rapidi.'
      : 'Dubro ti osserva... Tocca qui per fare 2 minuti veloci e salvare la fiamma!';

    self.registration.showNotification(title, {
      body,
      icon,
      badge: '/icon.svg',
      tag: 'croatianbox-pinned-streak-widget',
      renotify: false,
      silent: true,
      requireInteraction: true,
      actions: [
        {
          action: 'open_target',
          title: doneToday ? '⚡ Continua (+XP)' : '🔥 Salva Streak Ora',
        },
      ],
      data: { url: '/' },
    });
  }
});

self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  const targetUrl = (event.notification.data && event.notification.data.url) || '/';
  event.waitUntil(
    self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then((clientList) => {
      for (const client of clientList) {
        if ('focus' in client) {
          client.navigate(targetUrl);
          return client.focus();
        }
      }
      if (self.clients.openWindow) {
        return self.clients.openWindow(targetUrl);
      }
    })
  );
});
