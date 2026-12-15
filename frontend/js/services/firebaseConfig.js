/**
 * firebaseConfig.js — konfigurasi Firebase Web App untuk push FCM.
 * Selama masih kosong, tombol "Aktifkan Notifikasi Push" tetap memakai
 * Notification API browser (notifikasi lokal) tanpa FCM.
 */
export const FIREBASE_CONFIG = {
  apiKey: 'AIzaSyCabvADr3UcfyLx5UtnpMUOHUa5jZby_Vw',
  authDomain: 'findineer-notif.firebaseapp.com',
  projectId: 'findineer-notif',
  storageBucket: 'findineer-notif.firebasestorage.app',
  messagingSenderId: '994569617785',
  appId: '1:994569617785:web:082c87ef43290e6abd6fa8',
  measurementId: 'G-9GCJ1E65LJ',
};

export const FCM_VAPID_KEY = 'BHZLyxQ8glV7L8DGdbIndRW1JAgT9e994jDzVz93jLyJmG0zzPmuQ39R6fxw75_uWXnjX2kNon9tdaQme8sLmIk';

export function isFcmConfigured() {
  return Boolean(
    FIREBASE_CONFIG.apiKey &&
      FIREBASE_CONFIG.projectId &&
      FIREBASE_CONFIG.messagingSenderId &&
      FIREBASE_CONFIG.appId &&
      FCM_VAPID_KEY
  );
}
