/* global firebase */
/**
 * firebase-messaging-sw.js — service worker FCM.
 *
 * Konfigurasi Firebase dikirim oleh push.js lewat query string agar file ini
 * tidak menyimpan kredensial di repo.
 */
const params = new URLSearchParams(self.location.search);
let firebaseConfig = {};
try {
  firebaseConfig = JSON.parse(params.get('config') || '{}');
} catch {
  firebaseConfig = {};
}

importScripts('https://www.gstatic.com/firebasejs/10.12.2/firebase-app-compat.js');
importScripts('https://www.gstatic.com/firebasejs/10.12.2/firebase-messaging-compat.js');

if (firebaseConfig.apiKey) {
  firebase.initializeApp(firebaseConfig);
  const messaging = firebase.messaging();

  messaging.onBackgroundMessage((payload) => {
    const title = payload?.notification?.title || payload?.data?.title || 'FINDINEER';
    const body = payload?.notification?.body || payload?.data?.body || '';
    self.registration.showNotification(title, {
      body,
      icon: './assets/icons/brand-mark.svg',
      badge: './assets/icons/brand-mark.svg',
      data: payload?.data || {},
    });
  });
}

self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  const target = event.notification.data?.url || '../frontend/#/orders';
  event.waitUntil(
    clients.matchAll({ type: 'window', includeUncontrolled: true }).then((list) => {
      for (const client of list) {
        if ('focus' in client) {
          client.navigate(target);
          return client.focus();
        }
      }
      return clients.openWindow(target);
    })
  );
});
