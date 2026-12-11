/**
 * firebaseConfig.js — konfigurasi Firebase Web App untuk push FCM.
 * Selama masih kosong, tombol "Aktifkan Notifikasi Push" tetap memakai
 * Notification API browser (notifikasi lokal) tanpa FCM.
 */
export const FIREBASE_CONFIG = {
  apiKey: '',
  authDomain: '',
  projectId: '',
  storageBucket: '',
  messagingSenderId: '',
  appId: '',
};

export const FCM_VAPID_KEY = '';

export function isFcmConfigured() {
  return Boolean(
    FIREBASE_CONFIG.apiKey &&
      FIREBASE_CONFIG.projectId &&
      FIREBASE_CONFIG.messagingSenderId &&
      FIREBASE_CONFIG.appId &&
      FCM_VAPID_KEY
  );
}
