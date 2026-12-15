const CACHE_NAME = 'croatianbox-pwa-v2';
const OFFLINE_ASSETS = [
  '/',
  '/alphabet',
  '/grammar',
  '/survival',
  '/roleplay',
  '/slang',
  '/vault',
  '/stats',
  '/audio-walk',
  '/settings',
  '/icon.svg',
  '/manifest.json',
];

const SLANG_PUSH_POOL = [
  { title: '🔥 Parola da Strada del Giorno: "Kužiš?"', body: 'Significa "Capisci / Mi segui?" a Zagabria e sulla costa (in Bosnia/Serbia: "Kontaš?"). Fai 5 min di ripasso!' },
  { title: '🌊 Filosofia Adriatica: "Samo polako!"', body: 'Con calma, senza stress! Ma i tuoi 35 minuti di Croato ti aspettano per salvare la serie.' },
  { title: '🌶️ Balkan Unfiltered: "Svaka čast!"', body: '"Tanto di cappello!" — È quello che ti diranno a Dubrovnik dopo la sessione vocale di oggi.' },
  { title: '⚡ Regola d’Oro dei Clitici!', body: '"Ja sam ti ga dao" — Ti bastano 10 minuti di drill orale per automatizzarla.' },
  { title: '🦅 Dubro ti chiama dalla Riva!', body: 'Non perdere la tua fiamma giornaliera! Apri CroatianBox per 10 min di Shadowing.' },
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
  if (data.type === 'TRIGGER_STUDY_REMINDER') {
    self.registration.showNotification('🦅 CroatianBox — Protocollo 35 Minuti!', {
      body: data.body || 'È l’ora del tuo allenamento vocale adriatico: 10m Shadowing + 15m Roleplay + 10m Drill!',
      icon: '/icon.svg',
      badge: '/icon.svg',
      tag: 'daily-study',
      data: { url: '/' },
    });
  }

  if (data.type === 'TRIGGER_STREAK_SAVER') {
    self.registration.showNotification('🔥 Salva la tua Serie su CroatianBox!', {
      body: `Hai una serie attiva di ${data.streak || 1} giorni! Fai almeno un esercizio vocale prima di mezzanotte.`,
      icon: '/icon.svg',
      badge: '/icon.svg',
      tag: 'streak-saver',
      data: { url: '/' },
    });
  }

  if (data.type === 'TRIGGER_SLANG_OF_DAY') {
    const pick = SLANG_PUSH_POOL[Math.floor(Math.random() * SLANG_PUSH_POOL.length)];
    self.registration.showNotification(pick.title, {
      body: pick.body,
      icon: '/icon.svg',
      badge: '/icon.svg',
      tag: 'slang-day',
      data: { url: '/slang' },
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
