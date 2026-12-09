/**
 * firebaseConfig.js — isi dengan konfigurasi Firebase Web App untuk push FCM.
 *
 * Cara mengisi:
 *   1. Firebase Console → Project settings → General → Your apps (Web).
 *   2. Salin apiKey, authDomain, projectId, messagingSenderId, appId.
 *   3. Project settings → Cloud Messaging → Web Push certificates → buat key pair,
 *      salin public key ke FCM_VAPID_KEY.
 *   4. Isi juga kredensial service account FCM di Edge Function (lihat
 *      backend/supabase/functions/send-fcm/README.md).
 *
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
