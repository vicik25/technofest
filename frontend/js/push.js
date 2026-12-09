/**
 * push.js — pendaftaran Web Push FCM.
 *
 * Alur:
 *   1. Minta izin Notification.
 *   2. Bila Firebase dikonfigurasi, daftarkan service worker FCM dan ambil token.
 *   3. Simpan token ke tabel `push_tokens` lewat backend/api/notifications.js.
 *   4. DB trigger `enqueue_push_for_notification` memasukkan push ke `push_queue`.
 *   5. Edge Function `send-fcm` mengirim ke FCM HTTP v1.
 *
 * Tanpa konfigurasi Firebase, aplikasi tetap memakai notifikasi lokal browser
 * dan riwayat Realtime di dalam aplikasi.
 */
import { isLive, liveRegisterPushToken } from './liveBackend.js';
import { FCM_VAPID_KEY, FIREBASE_CONFIG, isFcmConfigured } from './firebaseConfig.js';

let activeToken = null;
let messagingInstance = null;

function showLocalNotification(title, body) {
  try {
    if ('Notification' in window && Notification.permission === 'granted') {
      new Notification(title || 'FINDINEER', {
        body: body || '',
        icon: './assets/icons/brand-mark.svg',
      });
    }
  } catch {
    // abaikan
  }
}

export function getActivePushToken() {
  return activeToken;
}

export async function registerPushNotifications() {
  if (typeof window === 'undefined' || !('Notification' in window)) {
    return { ok: false, mode: 'none', message: 'Browser ini tidak mendukung notifikasi.' };
  }

  const permission =
    Notification.permission === 'granted'
      ? 'granted'
      : await Notification.requestPermission().catch(() => 'denied');

  if (permission !== 'granted') {
    return { ok: false, mode: 'none', message: 'Izin notifikasi ditolak. Aktifkan dari pengaturan browser.' };
  }

  if (!isLive()) {
    return { ok: true, mode: 'local', message: 'Notifikasi lokal browser diaktifkan.' };
  }

  if (!isFcmConfigured()) {
    return {
      ok: true,
      mode: 'local',
      message: 'Notifikasi browser aktif. Isi frontend/js/firebaseConfig.js untuk push FCM penuh.',
    };
  }

  try {
    const [{ initializeApp, getApps }, { getMessaging, getToken, onMessage }] = await Promise.all([
      import('https://www.gstatic.com/firebasejs/10.12.2/firebase-app.js'),
      import('https://www.gstatic.com/firebasejs/10.12.2/firebase-messaging.js'),
    ]);

    const app = getApps().length ? getApps()[0] : initializeApp(FIREBASE_CONFIG);
    const messaging = getMessaging(app);
    messagingInstance = messaging;

    const params = new URLSearchParams({
      config: JSON.stringify(FIREBASE_CONFIG),
    });
    const registration = await navigator.serviceWorker.register(
      `./firebase-messaging-sw.js?${params.toString()}`
    );

    const token = await getToken(messaging, {
      vapidKey: FCM_VAPID_KEY,
      serviceWorkerRegistration: registration,
    });

    if (!token) {
      return { ok: false, mode: 'fcm', message: 'Token FCM tidak diperoleh. Periksa VAPID key.' };
    }

    activeToken = token;
    await liveRegisterPushToken(token, 'web');

    onMessage(messaging, (payload) => {
      const title = payload?.notification?.title || payload?.data?.title;
      const body = payload?.notification?.body || payload?.data?.body;
      showLocalNotification(title, body);
    });

    return { ok: true, mode: 'fcm', token, message: 'Push FCM aktif untuk pesanan & notifikasi toko.' };
  } catch (err) {
    console.warn('[push] gagal mendaftarkan FCM', err);
    return {
      ok: true,
      mode: 'local',
      message: `Push FCM gagal (${err.message || 'konfigurasi belum lengkap'}). Notifikasi browser tetap aktif.`,
    };
  }
}

export { messagingInstance };
