/**
 * state.js — Reactive application state + localStorage persistence for Guest Cart
 * and Frontend Demo Database (until backend/api.js Supabase integration is connected).
 */

import { createInitialDatabase } from './seedData.js';

const STORAGE_DB_KEY = 'findineer_demo_db_v1';
const STORAGE_CART_KEY = 'findineer_guest_cart_v1';
const STORAGE_SESSION_KEY = 'findineer_session_v1';
const STORAGE_BOOKING_KEY = 'findineer_active_foodcourt_booking_v1';
const STORAGE_FAV_KEY = 'findineer_favorites_v1';
const STORAGE_THEME_KEY = 'findineer_theme';

export function getTheme() {
  try {
    const saved = localStorage.getItem(STORAGE_THEME_KEY);
    if (saved === 'dark' || saved === 'light') return saved;
  } catch {
    // Ignore storage read error
  }
  if (typeof window !== 'undefined' && typeof window.matchMedia === 'function') {
    return window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
  }
  return 'light';
}

export function applyTheme(theme) {
  const mode = theme === 'dark' ? 'dark' : 'light';
  if (typeof document !== 'undefined' && document.documentElement) {
    document.documentElement.setAttribute('data-theme', mode);
    const meta = document.querySelector('meta[name="theme-color"]');
    if (meta) meta.setAttribute('content', mode === 'dark' ? '#181412' : '#D93632');
  }
  return mode;
}

export function setTheme(theme) {
  const mode = applyTheme(theme);
  try {
    localStorage.setItem(STORAGE_THEME_KEY, mode);
  } catch {
    // Ignore storage write error
  }
  return mode;
}

export function toggleTheme() {
  return setTheme(getTheme() === 'dark' ? 'light' : 'dark');
}

export function initThemeListener(onSystemChange) {
  applyTheme(getTheme());
  if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') return;
  const mq = window.matchMedia('(prefers-color-scheme: dark)');
  const handler = (ev) => {
    let saved = null;
    try {
      saved = localStorage.getItem(STORAGE_THEME_KEY);
    } catch {
      saved = null;
    }
    if (!saved) {
      applyTheme(ev.matches ? 'dark' : 'light');
      if (typeof onSystemChange === 'function') onSystemChange();
    }
  };
  if (typeof mq.addEventListener === 'function') {
    mq.addEventListener('change', handler);
  } else if (typeof mq.addListener === 'function') {
    mq.addListener(handler);
  }
}

function loadJson(key, fallback) {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return fallback;
    return JSON.parse(raw);
  } catch {
    return fallback;
  }
}

function saveJson(key, val) {
  try {
    localStorage.setItem(key, JSON.stringify(val));
  } catch {
    // Ignore storage quota errors gracefully
  }
}

const DEFAULT_STORE_MEDIA = {
  'warung-ayam-geprek-pesisir': {
    logo_url: './assets/images/ayam-geprek-logo.jpg',
    foto_url: './assets/images/ayam-geprek-banner.jpg',
  },
  'kopi-senja': {
    logo_url: './assets/images/kopi-senja-logo.jpg',
    foto_url: './assets/images/kopi-senja-banner.jpg',
  },
};

function normalizeDbIntegrity(db) {
  if (!db || typeof db !== 'object') return db;
  const needsMediaSeed = !db._brandMediaSeededV1;
  if (Array.isArray(db.stores)) {
    for (const store of db.stores) {
      if (!store) continue;
      if (store.slug === 'kopi-senja' || /\bcopy\s+senja\b/i.test(String(store.nama || ''))) {
        store.nama = 'Kopi Senja';
        store.slug = 'kopi-senja';
      }
      if (store.venue_id) {
        store.pakai_nomor_meja = false;
      }
      if (needsMediaSeed && DEFAULT_STORE_MEDIA[store.slug]) {
        if (!store.logo_url) store.logo_url = DEFAULT_STORE_MEDIA[store.slug].logo_url;
        if (!store.foto_url) store.foto_url = DEFAULT_STORE_MEDIA[store.slug].foto_url;
      }
    }
  }
  db._brandMediaSeededV1 = true;
  if (Array.isArray(db.products)) {
    for (const prod of db.products) {
      if (prod && /\bcopy\s+susu\s+senja\b/i.test(String(prod.nama || ''))) {
        prod.nama = 'Kopi susu senja';
      }
    }
  }
  if (db.storePaymentInfo && typeof db.storePaymentInfo === 'object') {
    for (const info of Object.values(db.storePaymentInfo)) {
      if (info && /\bcopy\s+senja\b/i.test(String(info.nama_merchant || ''))) {
        info.nama_merchant = 'Kopi Senja Official';
      }
    }
  }
  return db;
}

function initDb() {
  const existing = loadJson(STORAGE_DB_KEY, null);
  if (existing && Array.isArray(existing.stores) && Array.isArray(existing.products)) {
    const clean = normalizeDbIntegrity(existing);
    saveJson(STORAGE_DB_KEY, clean);
    return clean;
  }
  const fresh = normalizeDbIntegrity(createInitialDatabase());
  saveJson(STORAGE_DB_KEY, fresh);
  return fresh;
}

const initialCart = loadJson(STORAGE_CART_KEY, { storeId: null, storeName: '', storeSlug: '', items: [] });
const initialSession = loadJson(STORAGE_SESSION_KEY, { userId: null, posUnlockedStoreId: null });
const initialVenueBooking = loadJson(STORAGE_BOOKING_KEY, null);
const initialFavorites = loadJson(STORAGE_FAV_KEY, {});

const state = {
  route: '/',
  pendingRoute: null,
  query: {},
  db: initDb(),
  cart: initialCart,
  session: initialSession,
  activeVenueBooking: initialVenueBooking,
  favoritesByUser: initialFavorites && typeof initialFavorites === 'object' ? initialFavorites : {},
  marketplaceFilter: {
    search: '',
    kategori: 'all',
    openOnly: false,
    sortBy: 'rating',
    page: 1,
    pageSize: 9,
  },
  ownerFilter: {
    period: '7d',
    source: 'all',
    orderSource: 'all',
    orderMode: 'all',
    productSearch: '',
    productFilter: 'all',
    selectedProductId: null,
    selectedOrderId: null,
    mobileKanbanCol: 'placed',
  },
  adminTab: 'verification',
  adminSelectedStoreId: null,
  posTab: 'register',
  posCart: {
    items: [],
    modeLayanan: 'dine_in',
    tableId: null,
    namaPelanggan: 'Pelanggan Kasir',
    metodeBayar: 'tunai',
    uangDiterima: '',
    confirmedDigital: false,
  },
  pushEnabled: false,
  soundEnabled: true,
  mobileMenuOpen: false,
  bootLoading: true,
  routeLoading: false,
  routeError: null,
  authTransitioning: false,
  submittingKeys: {},
  toasts: [],
};

const listeners = new Set();

export function getState() {
  return state;
}

export function subscribe(fn) {
  listeners.add(fn);
  return () => listeners.delete(fn);
}

export function notifyState() {
  for (const fn of listeners) fn(state);
}

export function persistDb() {
  saveJson(STORAGE_DB_KEY, state.db);
}

export function persistCart() {
  saveJson(STORAGE_CART_KEY, state.cart);
}

export function persistSession() {
  saveJson(STORAGE_SESSION_KEY, state.session);
}

export function persistActiveVenueBooking(booking) {
  state.activeVenueBooking = booking;
  saveJson(STORAGE_BOOKING_KEY, booking);
}

export function persistFavorites() {
  saveJson(STORAGE_FAV_KEY, state.favoritesByUser);
}

function escapeToastText(str) {
  return String(str ?? '')
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;');
}

export function resetDemoDatabase() {
  state.db = createInitialDatabase();
  state.cart = { storeId: null, storeName: '', storeSlug: '', items: [] };
  state.session = { userId: null, posUnlockedStoreId: null };
  state.activeVenueBooking = null;
  state.favoritesByUser = {};
  state.adminSelectedStoreId = null;
  persistDb();
  persistCart();
  persistSession();
  persistFavorites();
  saveJson(STORAGE_BOOKING_KEY, null);
  notifyState();
}

export function addToast(message, variant = 'info') {
  const id = `t_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
  state.toasts = [{ id, message: escapeToastText(message), variant }];
  renderToasts();
  setTimeout(() => {
    state.toasts = state.toasts.filter((t) => t.id !== id);
    renderToasts();
  }, 2400);
}

export function renderToasts() {
  const root = document.getElementById('toast-root');
  if (!root) return;
  root.innerHTML = state.toasts
    .map(
      (t) => `<div class="toast-item ${t.variant === 'err' ? 'is-err' : t.variant === 'ok' ? 'is-ok' : ''}" role="status">${t.message}</div>`
    )
    .join('');
}
