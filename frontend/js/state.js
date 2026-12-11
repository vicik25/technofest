/**
 * state.js — Reactive application state + localStorage persistence for Guest Cart
 * and Frontend Demo Database (until backend/api.js Supabase integration is connected).
 */

import { createInitialDatabase } from './seedData.js';

const STORAGE_DB_KEY = 'findineer_demo_db_v1';
const STORAGE_CART_KEY = 'findineer_guest_cart_v1';
const STORAGE_SESSION_KEY = 'findineer_session_v1';
const STORAGE_BOOKING_KEY = 'findineer_active_foodcourt_booking_v1';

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

function initDb() {
  const existing = loadJson(STORAGE_DB_KEY, null);
  if (existing && Array.isArray(existing.stores) && Array.isArray(existing.products)) {
    return existing;
  }
  const fresh = createInitialDatabase();
  saveJson(STORAGE_DB_KEY, fresh);
  return fresh;
}

const initialCart = loadJson(STORAGE_CART_KEY, { storeId: null, storeName: '', storeSlug: '', items: [] });
const initialSession = loadJson(STORAGE_SESSION_KEY, { userId: null, posUnlockedStoreId: null });
const initialVenueBooking = loadJson(STORAGE_BOOKING_KEY, null);

const state = {
  route: '/',
  query: {},
  db: initDb(),
  cart: initialCart,
  session: initialSession,
  activeVenueBooking: initialVenueBooking,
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

export function resetDemoDatabase() {
  state.db = createInitialDatabase();
  state.cart = { storeId: null, storeName: '', storeSlug: '', items: [] };
  state.session = { userId: null, posUnlockedStoreId: null };
  state.activeVenueBooking = null;
  persistDb();
  persistCart();
  persistSession();
  saveJson(STORAGE_BOOKING_KEY, null);
  notifyState();
}

export function addToast(message, variant = 'info') {
  const id = `t_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
  state.toasts = [{ id, message, variant }];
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
