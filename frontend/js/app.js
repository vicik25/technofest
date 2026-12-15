/**
 * app.js — Application Router, Event Orchestration, and Modals for FINDINEER.
 */

import { ICONS } from './icons.js';
import { renderQrSvg } from './qr.js';
import {
  addToast,
  getState,
  getTheme,
  initThemeListener,
  resetDemoDatabase,
  subscribe,
  toggleTheme,
} from './state.js';
import {
  BACKEND_INTEGRATION_STATUS,
  addToCart,
  adminSaveVenue,
  adminToggleReviewVisibility,
  adminVerifyStore,
  applySimulationPriceChanges,
  clearCart,
  confirmPayment,
  createExpense,
  createOrder,
  createPosOrder,
  demoQuickLogin,
  fetchMyOrders,
  fetchNotifications,
  fetchOwnerProducts,
  fetchStoreDetail,
  fetchStoreOrders,
  getCurrentProfile,
  getSimulationTracking,
  getStoreReport,
  lockPosModeWithOwnerPassword,
  markAllNotificationsRead,
  markNotificationRead,
  prepareProductAvgVolume,
  prepareSimulationTracking,
  prepareStoreReport,
  registerOrUpdateOwnerStore,
  registerSessionResetHook,
  rejectPaymentProof,
  replaceCartWithStoreItem,
  saveProductWithCost,
  saveSimulationScenario,
  saveStorePaymentSettings,
  sendQuickMessage,
  setStorePin,
  setSimulationAlertSettings,
  signInWithWa,
  signOut,
  signUpAccount,
  submitReview,
  sweepExpiredPayments,
  toggleFavoriteStore,
  updateCartQty,
  updateOrderStatus,
  updateProfileName,
  uploadPaymentProof,
  verifyStorePin,
} from './services/apiAdapter.js';
import { bootstrapLive, cleanupRealtime, isLive } from './services/liveBackend.js';
import { registerPushNotifications } from './services/push.js';
import {
  PAYMENT_METHOD_LABELS,
  escapeHtml,
  formatDateTimeId,
  formatRupiah,
  playNotificationChime,
  processImageUpload,
  todayDateStr,
} from './utils.js';
import { renderStoreBannerVisual } from './components/cards.js';
import { renderBootSkeleton, renderErrorState, renderPageSkeleton } from './components/feedback.js';
import { heroStageState, renderHeroCenterPhoneContent, renderHomePage } from './pages/homePage.js';
import { renderMarketplacePage } from './pages/marketplacePage.js';
import { renderVenuePage } from './pages/venuePage.js';
import { renderStoreDetailPage } from './pages/storeDetailPage.js';
import { buildProductDetailModalHtml } from './pages/productDetailModal.js';
import { renderAuthPage } from './pages/authPage.js';
import { renderProfilePage } from './pages/profilePage.js';
import { buildTimeIsoFromToday, checkoutDraft, renderCartCheckoutPage } from './pages/cartCheckoutPage.js';
import { renderOrdersPage } from './pages/ordersPage.js';
import { renderOwnerSetupPage, setupDraft } from './pages/merchantSetupPage.js';
import { renderOwnerDashboard } from './pages/merchantDashboardPage.js';
import { productFormDraft, renderOwnerProducts } from './pages/merchantProductsPage.js';
import { renderOwnerOrders } from './pages/merchantOrdersPage.js';
import { buildReportCsv, renderOwnerReports, reportFilterDraft } from './pages/merchantReportsPage.js';
import { renderOwnerSettings, settingsDraft } from './pages/merchantSettingsPage.js';
import {
  buildSimulationBaseline,
  buildSimulationHelpModalHtml,
  getSimulationPriceChanges,
  renderOwnerSimulation,
  simulationDraft,
  syncSimulationForProduct,
} from './pages/simulationPage.js';
import { posFilterDraft, renderPosPage } from './pages/posPage.js';
import { adminFilterDraft, adminVenueDraft, renderAdminPage } from './pages/adminPage.js';

const uiState = {
  venueCat: 'all',
  storeTab: 'menu',
  storeMenuCat: 'all',
  ordersTab: 'active',
  openReviewOrderId: null,
};

const NOTIFICATION_REMINDER_INTERVAL_MS = 2 * 24 * 60 * 60 * 1000;
const NOTIFICATION_REMINDER_STORAGE_PREFIX = 'findineer_notification_reminder_v1:';
const shownNotificationReminders = new Set();

let demoLoginSeq = 0;
let routeLoadSeq = 0;

function workspaceOf(path = '/') {
  if (path.startsWith('/owner')) return 'owner';
  if (path.startsWith('/admin')) return 'admin';
  if (path === '/pos') return 'pos';
  return 'public';
}

function defaultRouteForRole(role, store) {
  if (role === 'owner') return store ? '/owner/dashboard' : '/owner/setup';
  if (role === 'admin') return '/admin/stores';
  return '/kedai';
}

function delayMs(ms = 85) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

async function prepareDataForPath(path) {
  const profile = getCurrentProfile();
  if (path === '/owner/dashboard') {
    if (profile?.store) {
      await Promise.all([
        prepareStoreReport(profile.store.id, {
          period: reportFilterDraft.period === 'custom' ? '7d' : reportFilterDraft.period,
        }),
        prepareStoreReport(profile.store.id, { period: 'today' }),
      ]);
    }
  } else if (path === '/owner/reports') {
    if (profile?.store) {
      await Promise.all([
        prepareStoreReport(profile.store.id, reportFilterDraft),
        prepareSimulationTracking(profile.store.id),
      ]);
    }
  } else if (path === '/owner/simulation') {
    if (profile?.store) {
      const products = fetchOwnerProducts(profile.store.id).filter((product) => product.aktif);
      await Promise.all([
        prepareStoreReport(profile.store.id, { period: '30d' }),
        prepareStoreReport(profile.store.id, { period: 'today' }),
        prepareSimulationTracking(profile.store.id),
        ...products.map((product) => prepareProductAvgVolume(profile.store.id, product.id)),
      ]);
    }
  } else if (path === '/pos' && profile?.store) {
    await prepareStoreReport(profile.store.id, { period: 'today' });
    await prepareStoreReport(profile.store.id, { period: '30d' });
  }
}

async function runWithContextualSkeleton(targetPath, asyncWork) {
  const state = getState();
  const seq = ++routeLoadSeq;
  state.pendingRoute = targetPath;
  state.routeLoading = true;
  state.routeError = null;
  renderApp();
  try {
    await Promise.all([Promise.resolve().then(asyncWork), delayMs(85)]);
  } catch (err) {
    if (seq === routeLoadSeq) {
      state.routeError = err?.message || 'Gagal memuat data halaman.';
    }
  } finally {
    if (seq === routeLoadSeq) {
      state.routeLoading = false;
      state.pendingRoute = null;
      renderApp();
    }
  }
}

function resetTransientDrafts() {
  uiState.venueCat = 'all';
  uiState.storeTab = 'menu';
  uiState.storeMenuCat = 'all';
  uiState.ordersTab = 'active';
  uiState.openReviewOrderId = null;

  Object.assign(checkoutDraft, {
    storeId: null,
    modeLayanan: null,
    posisi: 'here',
    arrivalTime: '',
    pickupDateTime: '',
    selectedTableId: null,
    reuseBookingId: null,
    paymentChannel: null,
    catatan: '',
  });
  Object.assign(setupDraft, {
    nama: '',
    kategori: 'makanan_berat',
    deskripsi: '',
    alamat: '',
    area: '',
    maps_url: '',
    logo_url: '',
    foto_url: '',
    mode_toko: 'public',
    venue_id: '',
    pakai_nomor_meja: false,
    table_count: 8,
    durasi_meja_menit: 90,
  });
  Object.assign(productFormDraft, {
    id: null,
    nama: '',
    kategori: 'Menu Utama',
    harga: '',
    hpp: '',
    stok: '',
    ambang_stok: 5,
    foto_url: '',
    aktif: true,
  });
  Object.assign(settingsDraft, {
    storeId: null,
    nama: undefined,
    area: undefined,
    kategori: undefined,
    logo_url: undefined,
    foto_url: undefined,
    qris_url: undefined,
    venue_id: undefined,
    pakai_nomor_meja: undefined,
  });
  Object.assign(simulationDraft, {
    storeId: null,
    productId: null,
    initialCapital: 5000000,
    newPrice: 0,
    ingredientCost: 0,
    productionCost: 0,
    variableCostPerUnit: 0,
    volumePerDay: 15,
    fixedCostMonthly: 3000000,
    scope: 'single',
    tab: 'scenario',
    priceChangePercent: 10,
    selectedProductIds: null,
    hppEdited: false,
  });
  Object.assign(posFilterDraft, { search: '', category: 'all' });
  Object.assign(adminVenueDraft, { id: null, nama: '', alamat: '', area: '', maps_url: '', tableCount: 8 });
  Object.assign(adminFilterDraft, { storeSearch: '', storeMode: 'all', storeStatus: 'all', reviewFilter: 'all' });
}

registerSessionResetHook(resetTransientDrafts);

const ROUTE_ALIASES = new Map([
  ['/cart', '/keranjang'],
  ['/checkout', '/keranjang'],
  ['/orders', '/pesanan'],
  ['/account', '/akun'],
  ['/login', '/masuk'],
  ['/register', '/daftar'],
  ['/owner/dashboard', '/owner'],
  ['/owner/products', '/owner/produk'],
  ['/owner/orders', '/owner/pesanan'],
  ['/owner/reports', '/owner/laporan'],
  ['/owner/simulation', '/owner/simulasi'],
  ['/owner/settings', '/owner/pengaturan'],
  ['/owner/setup', '/owner/setup'],
  ['/pos', '/kasir'],
  ['/admin/stores', '/admin'],
]);

const INTERNAL_ROUTE_ALIASES = new Map(
  Array.from(ROUTE_ALIASES, ([internalPath, cleanPath]) => [cleanPath, internalPath])
);

function normalizePath(path) {
  const normalized = `/${String(path || '/').replace(/^\/+|\/+$/g, '')}`;
  return normalized === '/' ? '/' : normalized;
}

function toCleanPath(path) {
  const normalized = normalizePath(path);
  if (ROUTE_ALIASES.has(normalized)) return ROUTE_ALIASES.get(normalized);
  if (normalized.startsWith('/store/')) return `/kedai/${normalized.slice('/store/'.length)}`;
  if (normalized.startsWith('/venue/')) return `/foodcourt/${normalized.slice('/venue/'.length)}`;
  return normalized;
}

function toInternalPath(path) {
  const normalized = normalizePath(path);
  if (INTERNAL_ROUTE_ALIASES.has(normalized)) return INTERNAL_ROUTE_ALIASES.get(normalized);
  if (normalized.startsWith('/kedai/')) return `/store/${normalized.slice('/kedai/'.length)}`;
  if (normalized.startsWith('/foodcourt/')) return `/venue/${normalized.slice('/foodcourt/'.length)}`;
  return normalized;
}

function parseRoute() {
  const legacyRoute = window.location.hash.startsWith('#/');
  const routeUrl = legacyRoute
    ? new URL(window.location.hash.slice(1), window.location.origin)
    : new URL(window.location.href);
  let pathname = routeUrl.pathname;

  if (pathname === '/frontend' || pathname === '/frontend/' || pathname === '/frontend/index.html' || pathname === '/index.html') {
    pathname = '/';
  }

  const params = Object.fromEntries(routeUrl.searchParams.entries());
  return {
    path: toInternalPath(pathname),
    cleanPath: toCleanPath(pathname),
    params,
    search: routeUrl.search,
    hash: legacyRoute ? '' : routeUrl.hash,
    legacyRoute,
  };
}

function routeHref(route) {
  const source = String(route || '/');
  const parsed = new URL(source.startsWith('#') ? source.slice(1) : source, window.location.origin);
  const cleanPath = toCleanPath(parsed.pathname);
  return `${cleanPath}${parsed.search}${parsed.hash}`;
}

function normalizeRouteLinks(root) {
  root.querySelectorAll('a[href^="#/"]').forEach((link) => {
    link.href = routeHref(link.getAttribute('href'));
    link.dataset.appRoute = '1';
  });
}

export function navigate(route) {
  const target = routeHref(route);
  const current = `${window.location.pathname}${window.location.search}${window.location.hash}`;
  if (current === target) {
    renderApp();
    return;
  }
  window.history.pushState(null, '', target);
  handleLocationNavigation();
}

function preserveFocusAroundRender(renderFn) {
  const active = document.activeElement;
  const activeId = active?.id || '';
  const selStart = typeof active?.selectionStart === 'number' ? active.selectionStart : null;
  const selEnd = typeof active?.selectionEnd === 'number' ? active.selectionEnd : null;

  renderFn();

  if (activeId) {
    const nextEl = document.getElementById(activeId);
    if (nextEl) {
      nextEl.focus({ preventScroll: true });
      if (selStart !== null && typeof nextEl.setSelectionRange === 'function') {
        try {
          nextEl.setSelectionRange(selStart, selEnd);
        } catch {
          // Input type like range/number/date may not support setSelectionRange
        }
      }
    }
  }
}

function renderApp() {
  const appEl = document.getElementById('app');
  if (!appEl) return;

  const state = getState();
  if (state.bootLoading) {
    appEl.innerHTML = renderBootSkeleton();
    return;
  }

  const { path, params } = parseRoute();
  const prevRoute = state.route;
  state.route = path;
  state.query = params;
  if (prevRoute && prevRoute !== path && !params.section && typeof window.scrollTo === 'function') {
    window.scrollTo(0, 0);
  }

  let html = '';
  if (state.authTransitioning || state.routeLoading) {
    html = renderPageSkeleton(state.pendingRoute || path);
  } else if (state.routeError) {
    html = renderErrorState({
      title: 'Gagal memuat halaman',
      message: state.routeError,
      retryAction: 'retry-route',
    });
  } else if (path === '/' || path === '') {
    html = renderHomePage();
  } else if (path === '/kedai') {
    html = renderMarketplacePage();
  } else if (path.startsWith('/venue/')) {
    const slug = decodeURIComponent(path.slice('/venue/'.length));
    html = renderVenuePage(slug, uiState.venueCat);
  } else if (path.startsWith('/store/')) {
    const slug = decodeURIComponent(path.slice('/store/'.length));
    html = renderStoreDetailPage(slug, { tab: uiState.storeTab, menuCat: uiState.storeMenuCat });
  } else if (path === '/login') {
    html = renderAuthPage({ mode: 'login', redirectTo: params.redirect || '' });
  } else if (path === '/register') {
    html = renderAuthPage({
      mode: 'register',
      defaultRole: params.role === 'owner' ? 'owner' : 'customer',
      redirectTo: params.redirect || '',
    });
  } else if (path === '/account') {
    html = renderProfilePage();
  } else if (path === '/checkout' || path === '/cart') {
    html = renderCartCheckoutPage();
  } else if (path === '/orders') {
    html = renderOrdersPage({ tab: uiState.ordersTab, openReviewOrderId: uiState.openReviewOrderId });
  } else if (path === '/owner/setup') {
    html = renderOwnerSetupPage();
  } else if (path === '/owner/dashboard') {
    html = renderOwnerDashboard();
  } else if (path === '/owner/products') {
    html = renderOwnerProducts();
  } else if (path === '/owner/orders') {
    html = renderOwnerOrders();
  } else if (path === '/owner/settings') {
    html = renderOwnerSettings();
  } else if (path === '/owner/reports') {
    html = renderOwnerReports();
  } else if (path === '/owner/simulation') {
    html = renderOwnerSimulation();
  } else if (path === '/pos') {
    html = renderPosPage();
  } else if (path === '/admin/stores') {
    html = renderAdminPage();
  } else {
    html = renderHomePage();
  }

  preserveFocusAroundRender(() => {
    appEl.innerHTML = html;
    normalizeRouteLinks(appEl);
    removeLiveDemoControls(appEl);
    if (prevRoute !== path) {
      const target = appEl.querySelector('.main-public, .merchant-content, .pos-workspace, .admin-shell .page-section');
      if (target) target.classList.add('page-enter');
    }
  });

  if (params.section === 'cara-kerja') {
    setTimeout(() => {
      document.getElementById('cara-kerja')?.scrollIntoView({ behavior: 'smooth' });
    }, 60);
  }

  observeVisualEffects();
  maybeShowNotificationReminder();
}

function removeLiveDemoControls(root) {
  if (!isLive() || !root || demoToolsEnabled()) return;

  root.querySelectorAll('[data-demo-only]').forEach((section) => section.remove());
  root
    .querySelectorAll('[data-action="demo-login"], [data-action="open-demo-switcher"], [data-action="reset-demo-data"]')
    .forEach((control) => {
      const row = control.closest('.row-wrap, .footer-links');
      control.remove();
      if (row && !row.querySelector('button, a, input, select, textarea')) row.remove();
    });
}

function demoToolsEnabled() {
  return typeof window !== 'undefined' && window.FINDINEER_ENABLE_DEMO_TOOLS === true;
}

async function withSubmitLock(key, fn) {
  const state = getState();
  if (state.submittingKeys[key]) return;
  state.submittingKeys[key] = true;
  renderApp();
  try {
    return await fn();
  } finally {
    delete state.submittingKeys[key];
    renderApp();
  }
}

// ==========================================================================
// MODALS
// ==========================================================================
function openModal(innerHtml) {
  const root = document.getElementById('modal-root');
  if (!root) return;
  root.innerHTML = `
    <div class="modal-backdrop" data-modal-backdrop="1" role="dialog" aria-modal="true">
      <div class="modal-card">${innerHtml}</div>
    </div>
  `;
  normalizeRouteLinks(root);
  removeLiveDemoControls(root);
}

function closeModal() {
  const root = document.getElementById('modal-root');
  if (root) root.innerHTML = '';
}

function maybeShowNotificationReminder() {
  const state = getState();
  if (state.bootLoading || state.routeLoading || state.authTransitioning || state.routeError) return;

  const profile = getCurrentProfile();
  if (!profile?.id || typeof window === 'undefined' || !('Notification' in window)) return;
  if (Notification.permission === 'granted') return;

  const storageKey = `${NOTIFICATION_REMINDER_STORAGE_PREFIX}${profile.id}`;
  if (shownNotificationReminders.has(storageKey)) return;

  const now = Date.now();
  let lastPromptAt = 0;
  try {
    lastPromptAt = Number(localStorage.getItem(storageKey)) || 0;
  } catch {
    lastPromptAt = 0;
  }
  if (now - lastPromptAt < NOTIFICATION_REMINDER_INTERVAL_MS) return;

  const modalRoot = document.getElementById('modal-root');
  if (modalRoot?.innerHTML.trim()) return;

  shownNotificationReminders.add(storageKey);
  try {
    localStorage.setItem(storageKey, String(now));
  } catch {
    // Keep this reminder to at most once per page session if storage is unavailable.
  }

  const permissionDenied = Notification.permission === 'denied';
  openModal(`
    <section class="stack-md" data-notification-reminder="true">
      <div class="row-between">
        <h2 class="font-display" style="font-size:1.2rem;color:var(--ink);">Aktifkan notifikasi FINDINEER?</h2>
        <button type="button" class="btn btn-sm btn-outline" data-action="close-modal">Tutup</button>
      </div>
      ${
        permissionDenied
          ? `
            <p class="text-muted" style="font-size:0.88rem;">Izin notifikasi untuk situs ini sebelumnya diblokir. Untuk mengaktifkannya, buka ikon pengaturan/kunci di samping alamat situs, masuk ke <strong>Setelan situs → Notifikasi</strong>, lalu pilih <strong>Izinkan</strong> dan muat ulang halaman.</p>
            <p class="text-soft" style="font-size:0.8rem;">Demi keamanan, browser tidak mengizinkan FINDINEER membuka setelan izin itu secara langsung.</p>
            <button type="button" class="btn btn-outline" data-action="close-modal">Nanti saja</button>
          `
          : `
            <p class="text-muted" style="font-size:0.88rem;">Notifikasi membantu memberi tahu perubahan pesanan. Ini opsional; FINDINEER tetap bisa digunakan tanpa mengaktifkannya.</p>
            <p class="text-soft" style="font-size:0.8rem;">Browser akan menampilkan permintaan izin. Kamu bisa menolaknya atau memilih “Nanti saja”.</p>
            <div class="row-wrap">
              <button type="button" class="btn btn-primary" data-action="enable-push">${ICONS.bell} Aktifkan notifikasi</button>
              <button type="button" class="btn btn-outline" data-action="close-modal">Nanti saja</button>
            </div>
          `
      }
    </section>
  `);
}

function showShareStoreModal(storeId) {
  const { db } = getState();
  const store = db.stores.find((s) => s.id === storeId);
  if (!store) return;
  const shareUrl = new URL(toCleanPath(`/store/${store.slug}`), window.location.origin).href;
  const qrSvg = renderQrSvg(shareUrl, { size: 190, label: `QR Toko ${store.nama}` });
  const waShare = `https://wa.me/?text=${encodeURIComponent(`Yuk pesan makanan dari ${store.nama} di FINDINEER: ${shareUrl}`)}`;

  openModal(`
    <div class="row-between">
      <h2 class="font-display" style="font-size:1.25rem;color:var(--ink);">Bagikan Toko</h2>
      <button type="button" class="btn btn-sm btn-outline" data-action="close-modal">Tutup</button>
    </div>
    <p class="text-muted" style="font-size:0.86rem;">Pelanggan bisa membuka link ini langsung tanpa harus membuat akun terlebih dahulu.</p>
    <div style="display:grid;place-items:center;padding:16px;background:var(--cream-card);border:var(--border-subtle);border-radius:14px;">
      ${qrSvg}
      <strong style="margin-top:10px;color:var(--ink);">${escapeHtml(store.nama)}</strong>
      <span class="text-soft" style="font-size:0.78rem;">Scan untuk lihat menu &amp; pesan</span>
    </div>
    <div class="row-wrap">
      <input class="input" style="flex:1;" value="${escapeHtml(shareUrl)}" readonly />
      <button type="button" class="btn btn-primary" data-action="copy-text" data-text="${escapeHtml(shareUrl)}">${ICONS.copy} Salin</button>
    </div>
    <div class="row-wrap">
      <a href="${escapeHtml(waShare)}" target="_blank" rel="noopener noreferrer" class="btn btn-yellow" style="flex:1;">${ICONS.whatsapp} Bagikan ke WhatsApp</a>
      <button type="button" class="btn btn-outline" style="flex:1;" data-action="download-qr" data-url="${escapeHtml(shareUrl)}" data-filename="qr-${escapeHtml(store.slug)}.svg">Unduh QR Cetak</button>
    </div>
  `);
}

function showPickupQrModal(orderId) {
  const ord = fetchMyOrders().find((o) => o.id === orderId);
  if (!ord) return;
  const store = ord.store || null;
  const qrSvg = renderQrSvg(`FINDINEER:${ord.kode}:${ord.id}`, { size: 185, label: `Kode Pesanan ${ord.kode}` });

  openModal(`
    <div class="row-between">
      <h2 class="font-display" style="font-size:1.25rem;color:var(--ink);">Tunjukkan ke Kasir / Pelayan</h2>
      <button type="button" class="btn btn-sm btn-outline" data-action="close-modal">Tutup</button>
    </div>
    <div style="display:grid;place-items:center;padding:18px;background:var(--cream-card);border:var(--border-subtle);border-radius:14px;text-align:center;">
      <strong class="mono-code" style="font-size:2rem;color:var(--tomato-deep);">#${escapeHtml(ord.kode)}</strong>
      ${ord.nomor_antrean ? `<span class="badge badge-cobalt" style="margin-bottom:10px;">Nomor Antrean A-${String(ord.nomor_antrean).padStart(2, '0')}</span>` : ''}
      ${qrSvg}
      <div style="margin-top:10px;font-weight:700;">${escapeHtml(store?.nama || '')}</div>
      <div class="text-muted" style="font-size:0.84rem;">a.n. ${escapeHtml(ord.nama_pelanggan)} &bull; Total ${formatRupiah(ord.total)}</div>
    </div>
  `);
}

function showAccountMenuModal() {
  const profile = getCurrentProfile();
  if (!profile) return;

  openModal(`
    <div class="row-between">
      <h2 class="font-display" style="font-size:1.25rem;color:var(--ink);">Akun &amp; Peran</h2>
      <button type="button" class="btn btn-sm btn-outline" data-action="close-modal">Tutup</button>
    </div>
    <div class="paper-well stack-sm" style="gap:4px;">
      <strong>${escapeHtml(profile.nama)}</strong>
      <span class="text-muted" style="font-size:0.84rem;">WhatsApp: ${escapeHtml(profile.no_wa)} &bull; Peran: <strong>${escapeHtml(profile.role)}</strong></span>
      <span class="text-soft" style="font-size:0.76rem;">Mode backend: ${escapeHtml(BACKEND_INTEGRATION_STATUS.mode)}</span>
    </div>
    <div class="stack-sm">
      <a href="#/account" class="btn btn-yellow" data-action="close-modal">${ICONS.user} Halaman Akun &amp; Pengaturan</a>
      ${profile.role === 'owner' ? `<a href="#/owner/dashboard" class="btn btn-primary" data-action="close-modal">Buka Dashboard Merchant</a>` : ''}
      ${profile.role === 'admin' ? `<a href="#/admin/stores" class="btn btn-primary" data-action="close-modal">Buka Dashboard Admin</a>` : ''}
      <a href="#/orders" class="btn btn-outline" data-action="close-modal">Riwayat Pesanan Saya</a>
      <button type="button" class="btn btn-danger-outline" data-action="logout">Keluar dari Akun</button>
    </div>
    <div data-demo-only style="border-top:1px solid var(--sand-line);padding-top:12px;" class="stack-sm">
      <strong style="font-size:0.84rem;">Ganti Cepat Akun Demo:</strong>
      <div class="row-wrap">
        <button type="button" class="btn btn-sm btn-outline" data-action="demo-login" data-role="customer" data-redirect="/kedai">Pelanggan (Rina)</button>
        <button type="button" class="btn btn-sm btn-outline" data-action="demo-login" data-role="owner" data-redirect="/owner/dashboard">Pemilik (Budi)</button>
        <button type="button" class="btn btn-sm btn-outline" data-action="demo-login" data-role="admin" data-redirect="/admin/stores">Admin</button>
      </div>
    </div>
  `);
}

function showMerchantMoreModal() {
  const profile = getCurrentProfile();
  if (!profile || profile.role !== 'owner' || !profile.store) return;
  const store = profile.store;
  const isDark = getTheme() === 'dark';

  openModal(`
    <div class="row-between">
      <div>
        <span class="badge badge-warn">MENU TOKO</span>
        <h2 class="font-display" style="font-size:1.22rem;color:var(--ink);margin-top:4px;">${escapeHtml(store.nama)}</h2>
      </div>
      <button type="button" class="btn btn-sm btn-outline" data-action="close-modal">Tutup</button>
    </div>

    <div class="merchant-more-grid">
      <button type="button" class="merchant-more-item is-pos" data-action="open-pos-pin-modal">
        <span class="row-wrap" style="gap:10px;">
          ${ICONS.cashier}
          <span>Buka Mode Kasir (POS)</span>
        </span>
        <span class="mono-code" style="font-size:0.74rem;">Akses Cepat &rarr;</span>
      </button>

      <a href="#/owner/reports" class="merchant-more-item" data-action="close-modal">
        ${ICONS.chart}
        <span>Laporan &amp; Biaya</span>
        <span class="text-soft" style="font-size:0.74rem;font-weight:500;">Omzet, pengeluaran &amp; ekspor</span>
      </a>

      <a href="#/owner/settings" class="merchant-more-item" data-action="close-modal">
        ${ICONS.settings}
        <span>Pengaturan Toko &amp; QR</span>
        <span class="text-soft" style="font-size:0.74rem;font-weight:500;">Banner, jam buka &amp; mode</span>
      </a>

      <a href="#/kedai" class="merchant-more-item" data-action="close-modal">
        ${ICONS.store}
        <span>Lihat Marketplace</span>
        <span class="text-soft" style="font-size:0.74rem;font-weight:500;">Pratinjau sisi pelanggan</span>
      </a>

      <button type="button" class="merchant-more-item" data-action="toggle-theme">
        ${isDark ? ICONS.sun : ICONS.moon}
        <span>${isDark ? 'Mode Terang' : 'Mode Gelap'}</span>
        <span class="text-soft" style="font-size:0.74rem;font-weight:500;">Ubah tampilan layar</span>
      </button>
    </div>

    <div class="row-between" style="border-top:1px solid var(--sand-line);padding-top:12px;">
      <button type="button" class="btn btn-sm btn-outline" data-action="open-account-menu">${ICONS.user} Akun &amp; Ganti Role</button>
      <a href="#/" class="btn btn-sm btn-outline" data-action="close-modal">${ICONS.home} Beranda</a>
    </div>
  `);
}

function showNotificationsModal() {
  const notifs = fetchNotifications();
  const unreadCount = notifs.filter((n) => !n.sudah_dibaca).length;

  openModal(`
    <div class="row-between">
      <div class="row-wrap" style="gap:8px;">
        <h2 class="font-display" style="font-size:1.25rem;color:var(--ink);">Notifikasi</h2>
        ${unreadCount > 0 ? `<span class="badge badge-warn">${unreadCount} baru</span>` : ''}
      </div>
      <div class="row-wrap" style="gap:6px;">
        ${unreadCount > 0 ? `<button type="button" class="btn btn-sm btn-yellow" data-action="mark-all-notifs-read">Tandai semua dibaca</button>` : ''}
        <button type="button" class="btn btn-sm btn-outline" data-action="close-modal">Tutup</button>
      </div>
    </div>
    ${
      notifs.length > 0
        ? `<div class="stack-sm">
            ${notifs
              .slice(0, 15)
              .map(
                (n) => `
              <div class="paper-well stack-sm" style="gap:4px;border-left:${n.sudah_dibaca ? '1.5px solid var(--sand-line)' : '4px solid var(--tomato)'};">
                <div class="row-between">
                  <strong style="font-size:0.88rem;">${escapeHtml(n.judul)}</strong>
                  <span class="text-soft" style="font-size:0.74rem;">${escapeHtml(formatDateTimeId(n.created_at))}</span>
                </div>
                <p class="text-muted" style="font-size:0.84rem;">${escapeHtml(n.isi)}</p>
                ${
                  !n.sudah_dibaca
                    ? `<div><button type="button" class="btn btn-sm btn-outline" style="min-height:28px;padding:3px 10px;font-size:0.75rem;" data-action="mark-notif-read" data-notif-id="${escapeHtml(n.id)}">Tandai dibaca</button></div>`
                    : ''
                }
              </div>
            `
              )
              .join('')}
          </div>`
        : `<p class="text-muted">Belum ada notifikasi baru.</p>`
    }
  `);
}

function showProofInspectionModal(orderId) {
  const profile = getCurrentProfile();
  const orders = profile?.store ? fetchStoreOrders(profile.store.id) : fetchMyOrders();
  const ord = orders.find((o) => o.id === orderId);
  if (!ord) return;

  openModal(`
    <div class="row-between">
      <h2 class="font-display" style="font-size:1.25rem;color:var(--ink);">Bukti Pembayaran #${escapeHtml(ord.kode)}</h2>
      <button type="button" class="btn btn-sm btn-outline" data-action="close-modal">Tutup</button>
    </div>
    <div class="paper-well stack-sm" style="gap:4px;font-size:0.86rem;">
      <div><strong>Pelanggan:</strong> ${escapeHtml(ord.nama_pelanggan)}</div>
      <div><strong>Metode:</strong> ${escapeHtml(PAYMENT_METHOD_LABELS[ord.payment?.metode] || 'QRIS')} &bull; <strong>Nominal:</strong> ${formatRupiah(ord.total)}</div>
    </div>
    <div style="display:grid;place-items:center;background:#FFFFFF;padding:12px;border-radius:12px;border:var(--border-subtle);">
      ${
        ord.payment?.bukti_url
          ? `<img src="${escapeHtml(ord.payment.bukti_url)}" alt="Bukti bayar ${escapeHtml(ord.kode)}" style="max-height:280px;object-fit:contain;" />`
          : `<span class="text-muted">Tidak ada foto bukti.</span>`
      }
    </div>
    <form id="reject-proof-form" class="stack-sm" data-order-id="${escapeHtml(ord.id)}">
      <label class="field-label" for="proof-reject-reason">Alasan jika bukti ditolak (maks. 200 karakter)</label>
      <input id="proof-reject-reason" name="alasan" maxlength="200" class="input" placeholder="Mis. Nominal tidak sesuai atau foto buram..." />
      <div class="row-wrap">
        <button type="submit" class="btn btn-danger-outline" style="flex:1;">Tolak bukti</button>
        <button type="button" class="btn btn-ok" style="flex:1;" data-action="owner-confirm-payment" data-order-id="${escapeHtml(ord.id)}">Konfirmasi lunas</button>
      </div>
    </form>
  `);
}

function showQuickMessageModal(orderId) {
  const profile = getCurrentProfile();
  if (!profile?.store) return;
  const templates = ['Bahan habis', 'Terlambat 15 menit', 'Silakan menuju kasir'];

  openModal(`
    <div class="row-between">
      <h2 class="font-display" style="font-size:1.25rem;color:var(--ink);">
        ${orderId ? 'Kirim Pesan Cepat ke Pelanggan' : 'Kirim ke Semua Pesanan Aktif'}
      </h2>
      <button type="button" class="btn btn-sm btn-outline" data-action="close-modal">Tutup</button>
    </div>
    <div class="chip-row">
      ${templates
        .map(
          (tpl) => `<button type="button" class="chip" data-action="fill-quick-msg" data-msg="${escapeHtml(tpl)}">${escapeHtml(tpl)}</button>`
        )
        .join('')}
    </div>
    <form id="quick-msg-form" class="stack-md" data-order-id="${escapeHtml(orderId || '')}">
      <div class="field">
        <label class="field-label" for="qm-input">Pesan singkat (maks. 100 karakter)</label>
        <input id="qm-input" name="pesan" maxlength="100" class="input" placeholder="Tulis pesan untuk pelanggan..." required />
      </div>
      <button type="submit" class="btn btn-primary btn-block">Kirim Notifikasi Pesan</button>
    </form>
  `);
}

function showPosReceiptModal(order, store) {
  openModal(`
    <div class="row-between no-print">
      <h2 class="font-display" style="font-size:1.25rem;color:var(--ink);">Struk Transaksi POS</h2>
      <button type="button" class="btn btn-sm btn-outline" data-action="close-modal">Tutup</button>
    </div>
    <div class="stack-sm" style="font-family:var(--font-mono);font-size:0.84rem;background:var(--cream-card);color:var(--ink);padding:18px;border:1.5px dashed var(--border-ink);border-radius:12px;">
      <div style="text-align:center;">
        <strong style="font-size:1rem;">${escapeHtml(store.nama)}</strong>
        <div>${escapeHtml(store.alamat)}</div>
        <div style="margin-top:4px;">#${escapeHtml(order.kode)} &bull; ${escapeHtml(formatDateTimeId(order.created_at))}</div>
      </div>
      <hr style="border:none;border-top:1px dashed var(--sand-line);width:100%;" />
      ${order.items
        .map(
          (it) => `
        <div class="row-between">
          <span>${it.qty}x ${escapeHtml(it.nama_snapshot)}</span>
          <span>${formatRupiah(it.harga_snapshot * it.qty)}</span>
        </div>
      `
        )
        .join('')}
      <hr style="border:none;border-top:1px dashed var(--sand-line);width:100%;" />
      <div class="row-between"><strong>TOTAL</strong><strong>${formatRupiah(order.total)}</strong></div>
      <div class="row-between"><span>Metode</span><span>${escapeHtml(PAYMENT_METHOD_LABELS[order.payment?.metode] || 'Tunai')}</span></div>
      ${
        order.payment?.metode === 'tunai'
          ? `<div class="row-between"><span>Tunai</span><span>${formatRupiah(order.payment.uang_diterima)}</span></div>
             <div class="row-between"><span>Kembali</span><span>${formatRupiah(order.payment.kembalian || 0)}</span></div>`
          : ''
      }
      <div style="text-align:center;margin-top:8px;">Terima kasih &bull; Lunas</div>
    </div>
    <div class="row-wrap no-print">
      <button type="button" class="btn btn-outline" style="flex:1;" onclick="window.print()">Cetak Struk</button>
      <button type="button" class="btn btn-primary" style="flex:1;" data-action="close-modal">Transaksi Baru</button>
    </div>
  `);
}

// ==========================================================================
// GLOBAL EVENT DELEGATION
// ==========================================================================
function bindEvents() {
  document.addEventListener('click', (e) => {
    const backdrop = e.target.closest('[data-modal-backdrop]');
    if (backdrop && e.target === backdrop) {
      closeModal();
      return;
    }

    const routeLink = e.target.closest('a[data-app-route]');
    if (
      routeLink &&
      (!routeLink.dataset.action || routeLink.dataset.action === 'close-modal') &&
      e.button === 0 &&
      !e.defaultPrevented &&
      !e.metaKey &&
      !e.ctrlKey &&
      !e.shiftKey &&
      !e.altKey &&
      (!routeLink.target || routeLink.target === '_self')
    ) {
      e.preventDefault();
      if (routeLink.dataset.action === 'close-modal') closeModal();
      navigate(routeLink.getAttribute('href'));
      return;
    }

    const actionEl = e.target.closest('[data-action]');
    if (actionEl) {
      handleActionClick(actionEl, e);
      return;
    }

    const scrollHowEl = e.target.closest('[data-scroll-how]');
    if (scrollHowEl && getState().route === '/') {
      e.preventDefault();
      document.getElementById('cara-kerja')?.scrollIntoView({ behavior: 'smooth' });
      return;
    }

    const navEl = e.target.closest('[data-nav]');
    if (navEl) {
      e.preventDefault();
      navigate(navEl.dataset.nav);
    }
  });

  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') closeModal();
    if (e.key === 'Enter') {
      const navEl = e.target.closest('[data-nav]');
      if (navEl) {
        e.preventDefault();
        navigate(navEl.dataset.nav);
      }
    }
  });

  document.addEventListener('input', (e) => {
    handleInputChange(e.target).catch((err) => addToast(err.message || 'Gagal memuat data.', 'err'));
  });

  document.addEventListener('change', (e) => {
    handleFileOrSelectChange(e.target);
  });

  document.addEventListener('submit', (e) => {
    handleFormSubmit(e);
  });
}

async function handleActionClick(el, event) {
  const action = el.dataset.action;
  const state = getState();

  try {
    if (action === 'toggle-like') {
      event.preventDefault();
      event.stopPropagation();
      const storeId = el.dataset.storeId;
      if (!storeId) return;
      const liked = toggleFavoriteStore(storeId);
      Array.from(document.querySelectorAll('[data-action="toggle-like"]'))
        .filter((btn) => btn.dataset.storeId === storeId)
        .forEach((btn) => {
          btn.classList.toggle('is-liked', liked);
          btn.setAttribute('aria-pressed', liked ? 'true' : 'false');
          const label = btn.querySelector('span');
          btn.innerHTML = `${liked ? ICONS.heartFilled : ICONS.heart}${label ? `<span>${liked ? 'Disukai' : 'Suka'}</span>` : ''}`;
          btn.classList.remove('is-pulsing');
          void btn.offsetWidth;
          btn.classList.add('is-pulsing');
        });
      return;
    }

    if (action === 'hero-act') {
      heroStageState.act = Number(el.dataset.act) || 0;
      heroStageState.mobilePhoneIdx = 1;
      applyHeroActUpdate();
      return;
    }

    if (action === 'hero-toggle-motion') {
      heroStageState.paused = !heroStageState.paused;
      document.body.classList.toggle('reduce-motion-paused', heroStageState.paused);
      const btn = document.getElementById('hero-motion-btn');
      if (btn) btn.textContent = heroStageState.paused ? '▶ Putar' : '❚❚ Jeda';
      return;
    }

    if (action === 'retry-route') {
      const target = parseRoute().path;
      await runWithContextualSkeleton(target, () => prepareDataForPath(target));
      return;
    }

    if (action === 'close-modal') {
      closeModal();
      return;
    }

    if (action === 'toggle-theme') {
      const next = toggleTheme();
      const modalRoot = document.getElementById('modal-root');
      const hadMoreModal = Boolean(modalRoot && modalRoot.querySelector('.merchant-more-grid'));
      renderApp();
      if (hadMoreModal) showMerchantMoreModal();
      addToast(next === 'dark' ? 'Mode Gelap aktif.' : 'Mode Terang aktif.', 'info');
      return;
    }

    if (action === 'open-account-menu') {
      showAccountMenuModal();
      return;
    }

    if (action === 'open-merchant-more') {
      showMerchantMoreModal();
      return;
    }

    if (action === 'sim-help') {
      openModal(buildSimulationHelpModalHtml());
      return;
    }

    if (action === 'open-product-detail') {
      const html = buildProductDetailModalHtml(el.dataset.storeSlug, el.dataset.productId);
      if (html) openModal(html);
      return;
    }

    if (action === 'open-demo-switcher') {
      if (isLive() && !demoToolsEnabled()) throw new Error('Akun demo dinonaktifkan saat Supabase live digunakan.');
      event.preventDefault();
      openModal(`
        <div class="row-between">
          <h2 class="font-display" style="font-size:1.25rem;color:var(--ink);">Pilih Akun Demo</h2>
          <button type="button" class="btn btn-sm btn-outline" data-action="close-modal">Tutup</button>
        </div>
        <p class="text-muted" style="font-size:0.86rem;">Uji langsung alur Pelanggan, Pemilik UMKM + Kasir POS, atau Admin Platform.</p>
        <div class="stack-sm">
          <button type="button" class="btn btn-primary" data-action="demo-login" data-role="customer" data-redirect="/kedai">Masuk Pelanggan (Rina Anggraini)</button>
          <button type="button" class="btn btn-yellow" data-action="demo-login" data-role="owner" data-redirect="/owner/dashboard">Masuk Pemilik UMKM (Budi Santoso)</button>
          <button type="button" class="btn btn-outline" data-action="demo-login" data-role="admin" data-redirect="/admin/stores">Masuk Admin Platform</button>
        </div>
      `);
      return;
    }

    if (action === 'reset-demo-data') {
      if (isLive() && !demoToolsEnabled()) throw new Error('Reset data demo tidak tersedia saat Supabase live digunakan.');
      event.preventDefault();
      resetDemoDatabase();
      addToast('Data simulasi dikembalikan ke kondisi awal.', 'ok');
      navigate('/');
      return;
    }

    if (action === 'demo-login') {
      if (isLive() && !demoToolsEnabled()) throw new Error('Login akun demo dinonaktifkan saat Supabase live digunakan.');
      const seq = ++demoLoginSeq;
      const role = el.dataset.role;
      const demoWa = el.dataset.demoWa || null;
      const redir = el.dataset.redirect;
      const initialTarget = redir || defaultRouteForRole(role, true);
      state.pendingRoute = initialTarget;
      state.authTransitioning = true;
      state.routeError = null;
      closeModal();
      renderApp();
      try {
        const [profile] = await Promise.all([demoQuickLogin({ role, noWa: demoWa }), delayMs(95)]);
        if (seq !== demoLoginSeq) return;
        const nextPath = redir || defaultRouteForRole(profile.role, profile.store);
        await prepareDataForPath(nextPath).catch(() => {});
        if (seq !== demoLoginSeq) return;
        state.authTransitioning = false;
        state.pendingRoute = null;
        addToast(`Masuk sebagai ${profile.nama}`, 'ok');
        navigate(nextPath);
      } catch (err) {
        if (seq === demoLoginSeq) {
          state.routeError = err?.message || 'Gagal masuk ke akun demo.';
          addToast(state.routeError, 'err');
        }
      } finally {
        if (seq === demoLoginSeq && state.authTransitioning) {
          state.authTransitioning = false;
          state.pendingRoute = null;
          renderApp();
        }
      }
      return;
    }

    if (action === 'logout') {
      closeModal();
      await runWithContextualSkeleton('/', async () => {
        await signOut();
      });
      addToast('Berhasil keluar dari akun.');
      navigate('/');
      return;
    }

    if (action === 'open-notifications') {
      showNotificationsModal();
      return;
    }

    if (action === 'mark-notif-read') {
      await markNotificationRead(el.dataset.notifId);
      showNotificationsModal();
      renderApp();
      return;
    }

    if (action === 'mark-all-notifs-read') {
      await markAllNotificationsRead();
      showNotificationsModal();
      renderApp();
      return;
    }

    if (action === 'copy-text') {
      navigator.clipboard?.writeText(el.dataset.text || '');
      addToast('Tersalin ke papan klip!', 'ok');
      return;
    }

    if (action === 'download-qr') {
      const svg = renderQrSvg(el.dataset.url || window.location.href, { size: 320 });
      const blob = new Blob([svg], { type: 'image/svg+xml' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = el.dataset.filename || 'qr-findineer.svg';
      a.click();
      URL.revokeObjectURL(url);
      addToast('QR Code toko berhasil diunduh.', 'ok');
      return;
    }

    if (action === 'share-store') {
      showShareStoreModal(el.dataset.storeId);
      return;
    }

    // Marketplace filters
    if (action === 'landing-filter-cat') {
      state.marketplaceFilter.kategori = el.dataset.cat || 'all';
      state.marketplaceFilter.page = 1;
      navigate('/kedai');
      return;
    }
    if (action === 'mp-cat') {
      state.marketplaceFilter.kategori = el.dataset.cat;
      state.marketplaceFilter.page = 1;
      renderApp();
      return;
    }
    if (action === 'mp-open-toggle') {
      state.marketplaceFilter.openOnly = !state.marketplaceFilter.openOnly;
      state.marketplaceFilter.page = 1;
      renderApp();
      return;
    }
    if (action === 'mp-page') {
      state.marketplaceFilter.page = Number(el.dataset.page) || 1;
      renderApp();
      window.scrollTo({ top: 0, behavior: 'smooth' });
      return;
    }
    if (action === 'mp-reset') {
      state.marketplaceFilter = { search: '', kategori: 'all', openOnly: false, sortBy: 'rating', page: 1, pageSize: 9 };
      renderApp();
      return;
    }

    // Venue & Store detail filters
    if (action === 'venue-cat') {
      uiState.venueCat = el.dataset.cat;
      renderApp();
      return;
    }
    if (action === 'venue-cat-reset') {
      uiState.venueCat = 'all';
      renderApp();
      return;
    }
    if (action === 'store-tab') {
      uiState.storeTab = el.dataset.tab;
      renderApp();
      return;
    }
    if (action === 'store-menu-cat') {
      uiState.storeMenuCat = el.dataset.cat;
      renderApp();
      return;
    }

    // Cart
    if (action === 'add-to-cart' || action === 'menu-qty') {
      const prodId = el.dataset.productId;
      const delta = action === 'add-to-cart' ? 1 : Number(el.dataset.delta);
      const prod = state.db.products.find((p) => p.id === prodId);
      if (!prod) return;
      const store = state.db.stores.find((s) => s.id === prod.store_id);
      if (state.route.startsWith('/checkout') || state.route.startsWith('/cart')) {
        updateCartQty(prodId, delta);
        renderApp();
        return;
      }
      const res = addToCart(store, prod, delta);
      if (res?.conflict) {
        openModal(`
          <div class="row-between">
            <h2 class="font-display" style="font-size:1.25rem;color:var(--ink);">Ganti Keranjang Toko?</h2>
            <button type="button" class="btn btn-sm btn-outline" data-action="close-modal">Batal</button>
          </div>
          <p class="text-muted">Satu checkout hanya untuk satu toko. Keranjang saat ini berisi menu dari <strong>${escapeHtml(res.currentStoreName)}</strong>. Ganti keranjang ke <strong>${escapeHtml(store.nama)}</strong>?</p>
          <div class="row-wrap">
            <button type="button" class="btn btn-outline" style="flex:1;" data-action="close-modal">Pertahankan</button>
            <button type="button" class="btn btn-primary" style="flex:1;" data-action="confirm-replace-cart" data-store-id="${escapeHtml(store.id)}" data-product-id="${escapeHtml(prod.id)}">Ganti Keranjang</button>
          </div>
        `);
        return;
      }
      if (action === 'add-to-cart') addToast(`${prod.nama} ditambahkan ke keranjang`, 'ok');
      if (document.getElementById('modal-root')?.innerHTML) {
        const updatedModal = buildProductDetailModalHtml(store.slug, prod.id);
        if (updatedModal) openModal(updatedModal);
      }
      renderApp();
      return;
    }

    if (action === 'confirm-replace-cart') {
      const store = state.db.stores.find((s) => s.id === el.dataset.storeId);
      const prod = state.db.products.find((p) => p.id === el.dataset.productId);
      if (store && prod) {
        replaceCartWithStoreItem(store, prod);
        addToast(`Keranjang diganti ke ${store.nama}`, 'ok');
      }
      closeModal();
      renderApp();
      return;
    }

    if (action === 'clear-cart') {
      clearCart();
      renderApp();
      return;
    }

    // Auth switch
    if (action === 'auth-switch') {
      navigate(el.dataset.mode === 'register' ? '/register' : '/login');
      return;
    }

    // Checkout interactions
    if (action === 'co-mode') {
      checkoutDraft.modeLayanan = el.dataset.mode;
      checkoutDraft.selectedTableId = null;
      checkoutDraft.reuseBookingId = null;
      renderApp();
      return;
    }
    if (action === 'co-posisi') {
      checkoutDraft.posisi = el.dataset.pos;
      checkoutDraft.selectedTableId = null;
      renderApp();
      return;
    }
    if (action === 'co-select-table') {
      checkoutDraft.selectedTableId = el.dataset.tableId;
      checkoutDraft.reuseBookingId = null;
      renderApp();
      return;
    }
    if (action === 'co-payment') {
      checkoutDraft.paymentChannel = el.dataset.pm;
      renderApp();
      return;
    }
    if (action === 'place-order') {
      await withSubmitLock('place-order', async () => {
        const storeDetail = fetchStoreDetail(state.cart.storeSlug);
        if (!storeDetail) return;
        const store = storeDetail.store;
        let waktuAmbil = null;
        if (checkoutDraft.modeLayanan === 'take_away') {
          waktuAmbil = buildTimeIsoFromToday(checkoutDraft.arrivalTime || '12:30');
        } else if (checkoutDraft.modeLayanan === 'pre_order') {
          waktuAmbil = checkoutDraft.pickupDateTime ? new Date(checkoutDraft.pickupDateTime).toISOString() : null;
        } else if (checkoutDraft.modeLayanan === 'dine_in' && checkoutDraft.posisi === 'coming') {
          waktuAmbil = buildTimeIsoFromToday(checkoutDraft.arrivalTime);
        }

        const ord = await createOrder({
          storeId: store.id,
          items: state.cart.items,
          modeLayanan: checkoutDraft.modeLayanan,
          paymentChannel: checkoutDraft.paymentChannel,
          waktuAmbil,
          tableId: checkoutDraft.selectedTableId,
          bookingId: null,
          catatan: checkoutDraft.catatan,
        });

        if (state.soundEnabled) playNotificationChime();
        addToast(`Pesanan #${ord.kode} berhasil dibuat!`, 'ok');
        uiState.ordersTab = 'active';
        navigate('/orders');
      });
      return;
    }

    // Orders page actions
    if (action === 'orders-tab') {
      uiState.ordersTab = el.dataset.tab;
      renderApp();
      return;
    }
    if (action === 'enable-push') {
      if (el.closest('[data-notification-reminder]')) closeModal();
      const result = await registerPushNotifications();
      state.pushEnabled = result.ok;
      addToast(result.message || (result.ok ? 'Notifikasi diaktifkan.' : 'Gagal mengaktifkan notifikasi.'), result.ok ? 'ok' : 'err');
      renderApp();
      return;
    }
    if (action === 'export-owner-report') {
      const profile = getCurrentProfile();
      if (!profile?.store) throw new Error('Toko pemilik tidak ditemukan.');
      const report = getStoreReport(profile.store.id, reportFilterDraft);
      const tracking = getSimulationTracking(profile.store.id);
      const csv = buildReportCsv(report, reportFilterDraft, tracking);
      const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = `findineer-laporan-${reportFilterDraft.period}-${todayDateStr()}.csv`;
      document.body.appendChild(link);
      link.click();
      link.remove();
      window.setTimeout(() => URL.revokeObjectURL(url), 1000);
      addToast('Laporan CSV berhasil diunduh dan dapat dibuka di Excel.', 'ok');
      return;
    }
    if (action === 'show-pickup-qr') {
      showPickupQrModal(el.dataset.orderId);
      return;
    }
    if (action === 'toggle-review-form') {
      uiState.openReviewOrderId = uiState.openReviewOrderId === el.dataset.orderId ? null : el.dataset.orderId;
      renderApp();
      return;
    }
    if (action === 'pick-star') {
      const form = el.closest('form');
      const val = Number(el.dataset.val);
      if (form) {
        form.querySelector('input[name="rating"]').value = String(val);
        form.querySelectorAll('.star-btn').forEach((btn) => {
          btn.classList.toggle('is-on', Number(btn.dataset.val) <= val);
        });
      }
      return;
    }

    // Owner Sidebar, Media Remove, Dashboard & Products
    if (action === 'toggle-mobile-sidebar') {
      state.mobileMenuOpen = !state.mobileMenuOpen;
      renderApp();
      return;
    }
    if (action === 'setup-remove-media') {
      setupDraft[el.dataset.field] = '';
      renderApp();
      return;
    }
    if (action === 'settings-remove-media') {
      settingsDraft[el.dataset.field] = '';
      renderApp();
      return;
    }
    if (action === 'owner-prod-remove-photo') {
      productFormDraft.foto_url = '';
      renderApp();
      return;
    }
    if (action === 'dash-period') {
      reportFilterDraft.period = el.dataset.period;
      const profile = getCurrentProfile();
      await runWithContextualSkeleton('/owner/dashboard', async () => {
        if (profile?.store) {
          await prepareStoreReport(profile.store.id, {
            period: reportFilterDraft.period === 'custom' ? '7d' : reportFilterDraft.period,
          });
        }
      });
      return;
    }
    if (action === 'owner-prod-filter') {
      state.ownerFilter.productFilter = el.dataset.val;
      renderApp();
      return;
    }
    if (action === 'owner-prod-new') {
      Object.assign(productFormDraft, {
        id: null,
        nama: '',
        kategori: 'Menu Utama',
        harga: '',
        hpp: '',
        stok: '',
        ambang_stok: 5,
        foto_url: '',
        aktif: true,
      });
      renderApp();
      return;
    }
    if (action === 'owner-prod-select') {
      const prod = state.db.products.find((p) => p.id === el.dataset.productId);
      if (prod) {
        Object.assign(productFormDraft, {
          id: prod.id,
          nama: prod.nama,
          kategori: prod.kategori,
          harga: prod.harga,
          hpp: prod.hpp ?? 0,
          stok: prod.stok,
          ambang_stok: prod.ambang_stok ?? 5,
          foto_url: prod.foto_url || '',
          aktif: prod.aktif,
        });
        renderApp();
      }
      return;
    }

    // Owner Orders Kanban
    if (action === 'owner-ord-source') {
      state.ownerFilter.orderSource = el.dataset.val;
      renderApp();
      return;
    }
    if (action === 'owner-ord-mode') {
      state.ownerFilter.orderMode = el.dataset.val;
      renderApp();
      return;
    }
    if (action === 'owner-mobile-kanban-col') {
      state.ownerFilter.mobileKanbanCol = el.dataset.col || 'placed';
      renderApp();
      return;
    }
    if (action === 'toggle-sound') {
      state.soundEnabled = !state.soundEnabled;
      renderApp();
      return;
    }
    if (action === 'owner-view-proof') {
      showProofInspectionModal(el.dataset.orderId);
      return;
    }
    if (action === 'owner-confirm-payment') {
      const ord = await confirmPayment(el.dataset.orderId);
      closeModal();
      addToast(`Pembayaran #${ord.kode} dikonfirmasi Lunas.`, 'ok');
      renderApp();
      return;
    }
    if (action === 'owner-advance-order') {
      const ord = await updateOrderStatus(el.dataset.orderId, el.dataset.next);
      addToast(`Pesanan #${ord.kode} -> ${ord.status_pesanan}`, 'ok');
      renderApp();
      return;
    }
    if (action === 'owner-reject-order') {
      openModal(`
        <div class="row-between">
          <h2 class="font-display" style="font-size:1.2rem;color:var(--err-ink);">Tolak Pesanan</h2>
          <button type="button" class="btn btn-sm btn-outline" data-action="close-modal">Batal</button>
        </div>
        <form id="reject-order-form" class="stack-md" data-order-id="${escapeHtml(el.dataset.orderId)}">
          <div class="field">
            <label class="field-label" for="ord-rej-reason">Alasan penolakan (wajib, terlihat oleh pelanggan)</label>
            <textarea id="ord-rej-reason" name="alasan" class="textarea" placeholder="Mis. Bahan ayam habis untuk malam ini..." required></textarea>
          </div>
          <button type="submit" class="btn btn-danger-outline btn-block">Tolak Pesanan &amp; Kembalikan Stok</button>
        </form>
      `);
      return;
    }
    if (action === 'owner-quick-msg') {
      showQuickMessageModal(el.dataset.orderId);
      return;
    }
    if (action === 'fill-quick-msg') {
      const inp = document.getElementById('qm-input');
      if (inp) inp.value = el.dataset.msg || '';
      return;
    }

    // Reports & Simulation
    if (action === 'rep-period') {
      reportFilterDraft.period = el.dataset.val;
      const profile = getCurrentProfile();
      await runWithContextualSkeleton('/owner/reports', async () => {
        if (profile?.store) {
          await prepareStoreReport(profile.store.id, reportFilterDraft);
        }
      });
      return;
    }
    if (action === 'rep-source') {
      reportFilterDraft.source = el.dataset.val;
      const profile = getCurrentProfile();
      await runWithContextualSkeleton('/owner/reports', async () => {
        if (profile?.store) {
          await prepareStoreReport(profile.store.id, reportFilterDraft);
        }
      });
      return;
    }
    if (action === 'sim-reset') {
      const profile = getCurrentProfile();
      if (profile?.store) {
        const prods = fetchOwnerProducts(profile.store.id).filter((p) => p.aktif);
        const sel = prods.find((p) => p.id === simulationDraft.productId) || prods[0];
        if (sel) {
          await prepareProductAvgVolume(profile.store.id, sel.id);
          const rep = getStoreReport(profile.store.id, { period: '30d' });
          syncSimulationForProduct(profile.store.id, sel, rep.totalMonthlyExpenses || 3000000);
          simulationDraft.scope = 'single';
          simulationDraft.tab = 'scenario';
          simulationDraft.priceChangePercent = 10;
          simulationDraft.selectedProductIds = null;
          renderApp();
        }
      }
      return;
    }
    if (action === 'sim-scope') {
      simulationDraft.scope = el.dataset.scope === 'store' ? 'store' : 'single';
      renderApp();
      return;
    }
    if (action === 'sim-tab') {
      simulationDraft.tab = el.dataset.tab === 'summary' ? 'summary' : 'scenario';
      renderApp();
      return;
    }
    if (action === 'sim-product-toggle') {
      const profile = getCurrentProfile();
      if (!profile?.store) return;
      const productIds = new Set(
        simulationDraft.selectedProductIds ||
          fetchOwnerProducts(profile.store.id).filter((product) => product.aktif).map((product) => product.id)
      );
      if (el.checked) productIds.add(el.dataset.productId);
      else productIds.delete(el.dataset.productId);
      simulationDraft.selectedProductIds = [...productIds];
      renderApp();
      return;
    }
    if (action === 'sim-apply-price') {
      const profile = getCurrentProfile();
      if (!profile?.store) throw new Error('Toko pemilik tidak ditemukan.');
      const changes = getSimulationPriceChanges(fetchOwnerProducts(profile.store.id));
      if (!changes.length) {
        addToast('Tidak ada perubahan harga atau HPP untuk diterapkan.', 'info');
        return;
      }
      openModal(`
        <div class="row-between">
          <h2 class="font-display" style="font-size:1.2rem;color:var(--ink);">Konfirmasi perubahan harga</h2>
          <button type="button" class="btn btn-sm btn-outline" data-action="close-modal">Batal</button>
        </div>
        <p class="text-muted" style="font-size:0.86rem;">Periksa perubahan berikut. Harga dan HPP pada semua menu akan disimpan sebagai satu transaksi; jika ada kegagalan, seluruh perubahan dibatalkan.</p>
        <div class="data-table-wrap" style="max-height:280px;overflow:auto;">
          <table class="data-table">
            <thead><tr><th>Menu</th><th>Harga lama</th><th>Harga baru</th><th>HPP baru</th></tr></thead>
            <tbody>${changes.map(({ product, price, hpp }) => `
              <tr><td>${escapeHtml(product.nama)}</td><td>${formatRupiah(product.harga)}</td><td><strong>${formatRupiah(price)}</strong></td><td>${formatRupiah(hpp)}</td></tr>
            `).join('')}</tbody>
          </table>
        </div>
        <button type="button" class="btn btn-primary btn-block" data-action="sim-confirm-apply">Konfirmasi &amp; Simpan ${changes.length} menu</button>
      `);
      return;
    }
    if (action === 'sim-confirm-apply') {
      const profile = getCurrentProfile();
      if (!profile?.store) throw new Error('Toko pemilik tidak ditemukan.');
      closeModal();
      const changes = getSimulationPriceChanges(fetchOwnerProducts(profile.store.id));
      if (!changes.length) {
        addToast('Data menu sudah berubah; tidak ada perubahan harga untuk disimpan.', 'info');
        return;
      }
      await withSubmitLock('sim-price-apply', async () => {
        const activeScenario = getSimulationTracking(profile.store.id).scenarios.find((scenario) => scenario.aktif);
        await applySimulationPriceChanges(
          profile.store.id,
          changes.map(({ product, price, hpp }) => ({
            productId: product.id,
            newPrice: price,
            newHpp: hpp,
          })),
          activeScenario?.id || null
        );
        closeModal();
        addToast(`${changes.length} perubahan harga berhasil disimpan dan dicatat.`, 'ok');
        renderApp();
      });
      return;
    }
    if (action === 'sim-save-baseline') {
      const profile = getCurrentProfile();
      if (!profile?.store) throw new Error('Toko pemilik tidak ditemukan.');
      const result = buildSimulationBaseline(profile.store.id, fetchOwnerProducts(profile.store.id));
      const name = simulationDraft.scenarioNameDraft.trim() || result.name;
      await saveSimulationScenario(profile.store.id, {
        name,
        scope: result.scope,
        baseline: result.baseline,
      });
      simulationDraft.scenarioNameDraft = '';
      await prepareSimulationTracking(profile.store.id);
      addToast('Skenario acuan berhasil disimpan.', 'ok');
      renderApp();
      return;
    }
    if (action === 'sim-save-alert-settings') {
      const profile = getCurrentProfile();
      if (!profile?.store) throw new Error('Toko pemilik tidak ditemukan.');
      await setSimulationAlertSettings(profile.store.id, {
        enabled: simulationDraft.alertEnabledDraft,
        thresholdPct: simulationDraft.alertThresholdDraft,
      });
      await prepareSimulationTracking(profile.store.id);
      addToast(
        simulationDraft.alertEnabledDraft
          ? 'Peringatan penyimpangan berhasil diaktifkan.'
          : 'Peringatan penyimpangan berhasil dinonaktifkan.',
        'ok'
      );
      renderApp();
      return;
    }

    // POS Mode Lock / Unlock / Actions
    if (action === 'open-pos-pin-modal') {
      const profile = getCurrentProfile();
      if (!profile?.store) return;
      if (state.session.posUnlockedStoreId === profile.store.id) {
        navigate('/pos');
        return;
      }
      openModal(`
        <div class="row-between">
          <h2 class="font-display" style="font-size:1.25rem;color:var(--ink);">Buka Mode Kasir (POS)</h2>
          <button type="button" class="btn btn-sm btn-outline" data-action="close-modal">Batal</button>
        </div>
        <form id="pos-pin-unlock-form" class="stack-md">
          <p class="text-muted" style="font-size:0.86rem;">Masukkan PIN Mode Kasir (4–6 angka). PIN bawaan demo: <code>1234</code>.</p>
          <input name="pin" type="password" inputmode="numeric" pattern="[0-9]{4,6}" maxlength="6" class="input" style="text-align:center;font-size:1.25rem;letter-spacing:0.25em;" placeholder="••••" required autofocus />
          <button type="submit" class="btn btn-primary btn-block">Masuk Mode Kasir</button>
        </form>
      `);
      return;
    }
    if (action === 'pos-exit-modal') {
      openModal(`
        <div class="row-between">
          <h2 class="font-display" style="font-size:1.25rem;color:var(--ink);">Kembali ke Mode Merchant</h2>
          <button type="button" class="btn btn-sm btn-outline" data-action="close-modal">Batal</button>
        </div>
        <form id="pos-exit-form" class="stack-md">
          <p class="text-muted" style="font-size:0.86rem;">Masukkan <strong>kata sandi pemilik</strong> untuk keluar dari Mode Kasir (kata sandi demo: <code>password123</code>).</p>
          <input name="password" type="password" class="input" placeholder="Kata sandi pemilik" required autofocus />
          <button type="submit" class="btn btn-primary btn-block">Verifikasi &amp; Buka Dashboard</button>
        </form>
      `);
      return;
    }
    if (action === 'pos-tab') {
      state.posTab = el.dataset.tab;
      renderApp();
      return;
    }
    if (action === 'pos-cat') {
      posFilterDraft.category = el.dataset.cat;
      renderApp();
      return;
    }
    if (action === 'pos-add') {
      const prod = state.db.products.find((p) => p.id === el.dataset.productId);
      if (!prod || prod.stok <= 0) return;
      const existing = state.posCart.items.find((i) => i.productId === prod.id);
      if (existing) {
        if (existing.qty + 1 > prod.stok) {
          addToast(`Stok ${prod.nama} tersisa ${prod.stok}`, 'err');
          return;
        }
        existing.qty += 1;
      } else {
        state.posCart.items.push({ productId: prod.id, nama: prod.nama, harga: prod.harga, qty: 1 });
      }
      renderApp();
      const totalEl = typeof document !== 'undefined' ? document.getElementById('pos-ticket-total') : null;
      if (totalEl) {
        totalEl.classList.remove('is-pulsing');
        void totalEl.offsetWidth;
        totalEl.classList.add('is-pulsing');
      }
      return;
    }
    if (action === 'pos-qty') {
      const prod = state.db.products.find((p) => p.id === el.dataset.productId);
      const item = state.posCart.items.find((i) => i.productId === el.dataset.productId);
      if (!item) return;
      const next = item.qty + Number(el.dataset.delta);
      if (next <= 0) {
        state.posCart.items = state.posCart.items.filter((i) => i.productId !== item.productId);
      } else if (prod && next > prod.stok) {
        addToast(`Stok tersisa ${prod.stok}`, 'err');
      } else {
        item.qty = next;
      }
      renderApp();
      return;
    }
    if (action === 'pos-clear') {
      state.posCart.items = [];
      state.posCart.uangDiterima = '';
      state.posCart.confirmedDigital = false;
      renderApp();
      return;
    }
    if (action === 'pos-mode') {
      state.posCart.modeLayanan = el.dataset.mode;
      renderApp();
      return;
    }
    if (action === 'pos-pm') {
      state.posCart.metodeBayar = el.dataset.pm;
      state.posCart.confirmedDigital = false;
      renderApp();
      return;
    }
    if (action === 'pos-cash-preset') {
      state.posCart.uangDiterima = el.dataset.val;
      renderApp();
      return;
    }
    if (action === 'pos-submit') {
      await withSubmitLock('pos-submit', async () => {
        const profile = getCurrentProfile();
        if (!profile?.store) return;
        const ord = await createPosOrder({
          storeId: profile.store.id,
          items: state.posCart.items,
          modeLayanan: state.posCart.modeLayanan,
          metodeBayar: state.posCart.metodeBayar,
          uangDiterima: state.posCart.uangDiterima,
          tableNomor: state.posCart.tableId ? Number(state.posCart.tableId) : null,
          namaPelanggan: state.posCart.namaPelanggan,
        });
        state.posCart.items = [];
        state.posCart.uangDiterima = '';
        state.posCart.confirmedDigital = false;
        addToast(`Transaksi kasir #${ord.kode} tercatat!`, 'ok');
        showPosReceiptModal(ord, profile.store);
      });
      return;
    }

    // Admin actions
    if (action === 'admin-tab') {
      state.adminTab = el.dataset.tab;
      renderApp();
      return;
    }
    if (action === 'admin-select-store') {
      state.adminSelectedStoreId = el.dataset.storeId;
      renderApp();
      return;
    }
    if (action === 'admin-verify') {
      await withSubmitLock('admin-verify', async () => {
        const form = document.getElementById('admin-verify-form');
        const alasan = form?.querySelector('[name="alasan"]')?.value || '';
        const st = await adminVerifyStore(el.dataset.storeId, el.dataset.decision, alasan);
        addToast(`Toko ${st.nama} -> ${st.status_verifikasi}`, 'ok');
        state.adminSelectedStoreId = null;
      });
      return;
    }
    if (action === 'admin-toggle-review') {
      const rev = await adminToggleReviewVisibility(el.dataset.reviewId);
      addToast(rev.disembunyikan ? 'Ulasan disembunyikan dari publik.' : 'Ulasan ditampilkan kembali.', 'ok');
      renderApp();
      return;
    }
    if (action === 'admin-review-filter') {
      adminFilterDraft.reviewFilter = el.dataset.val;
      renderApp();
      return;
    }
    if (action === 'admin-store-mode') {
      adminFilterDraft.storeMode = el.dataset.val;
      renderApp();
      return;
    }
    if (action === 'admin-store-status') {
      adminFilterDraft.storeStatus = el.dataset.val;
      renderApp();
      return;
    }
    if (action === 'admin-edit-venue') {
      const v = state.db.venues.find((x) => x.id === el.dataset.venueId);
      if (v) {
        Object.assign(adminVenueDraft, {
          id: v.id,
          nama: v.nama,
          alamat: v.alamat,
          area: v.area,
          maps_url: v.maps_url,
          tableCount: 6,
        });
        renderApp();
      }
      return;
    }
    if (action === 'admin-reset-venue') {
      Object.assign(adminVenueDraft, { id: null, nama: '', alamat: '', area: '', maps_url: '', tableCount: 8 });
      renderApp();
    }
  } catch (err) {
    addToast(err.message || 'Terjadi kesalahan.', 'err');
  }
}

function syncSetupField(target) {
  if (!target.name) return;
  if (target.type === 'checkbox') {
    setupDraft[target.name] = Boolean(target.checked);
  } else {
    setupDraft[target.name] = target.value;
  }
  if (target.name === 'venue_id' && target.value) {
    setupDraft.pakai_nomor_meja = false;
  }
  if (['deskripsi', 'nama', 'kategori', 'area', 'mode_toko', 'venue_id', 'pakai_nomor_meja'].includes(target.name)) {
    renderApp();
  }
}

async function handleInputChange(target) {
  const action = target.dataset.action;
  const state = getState();

  if (action === 'mp-search') {
    state.marketplaceFilter.search = target.value;
    state.marketplaceFilter.page = 1;
    renderApp();
    return;
  }
  if (action === 'co-notes') {
    checkoutDraft.catatan = target.value;
    const hint = target.closest('.field')?.querySelector('.field-hint');
    if (hint) hint.textContent = `${target.value.length}/200`;
    return;
  }
  if (action === 'setup-field') {
    syncSetupField(target);
    return;
  }
  if (action === 'owner-prod-search') {
    state.ownerFilter.productSearch = target.value;
    renderApp();
    return;
  }
  if (action === 'owner-prod-price-input') {
    productFormDraft.harga = target.value;
    renderApp();
    return;
  }
  if (action === 'owner-prod-hpp-input') {
    productFormDraft.hpp = target.value;
    renderApp();
    return;
  }
  if (action === 'admin-store-search') {
    adminFilterDraft.storeSearch = target.value;
    renderApp();
    return;
  }
  if (action === 'sim-scenario-name') {
    simulationDraft.scenarioNameDraft = target.value;
    return;
  }
  if (action === 'sim-alert-enabled') {
    simulationDraft.alertEnabledDraft = Boolean(target.checked);
    const saveButton = document.querySelector('[data-action="sim-save-alert-settings"]');
    const storeId = getCurrentProfile()?.store?.id;
    const hasBaseline = Boolean(storeId && getSimulationTracking(storeId).scenarios.some((scenario) => scenario.aktif));
    if (saveButton) saveButton.disabled = simulationDraft.alertEnabledDraft && !hasBaseline;
    return;
  }
  if (action === 'sim-alert-threshold') {
    simulationDraft.alertThresholdDraft = target.value;
    return;
  }
  if (action === 'sim-input') {
    const val = target.value === '' ? '' : Number(target.value);
    simulationDraft[target.dataset.field] = val;
    if (target.dataset.field === 'ingredientCost' || target.dataset.field === 'productionCost') {
      simulationDraft.hppEdited = true;
    }
    renderApp();
    return;
  }
  if (action === 'pos-search') {
    posFilterDraft.search = target.value;
    renderApp();
    return;
  }
  if (action === 'pos-cust-name') {
    state.posCart.namaPelanggan = target.value;
    return;
  }
  if (action === 'settings-field') {
    if (target.name && ['nama', 'area', 'kategori'].includes(target.name)) {
      settingsDraft[target.name] = target.value;
      refreshSettingsBannerPreview();
    }
    return;
  }
  if (action === 'pos-cash-input') {
    state.posCart.uangDiterima = target.value;
    renderApp();
  }
}

function refreshSettingsBannerPreview() {
  const wrap = document.getElementById('settings-banner-preview');
  const profile = getCurrentProfile();
  if (!wrap || !profile?.store) return;
  const previewStore = {
    ...profile.store,
    nama: settingsDraft.nama !== undefined ? settingsDraft.nama : profile.store.nama,
    area: settingsDraft.area !== undefined ? settingsDraft.area : profile.store.area,
    kategori: settingsDraft.kategori !== undefined ? settingsDraft.kategori : profile.store.kategori,
    logo_url: settingsDraft.logo_url !== undefined ? settingsDraft.logo_url : profile.store.logo_url,
    foto_url: settingsDraft.foto_url !== undefined ? settingsDraft.foto_url : profile.store.foto_url,
  };
  wrap.innerHTML = renderStoreBannerVisual(previewStore, { showMeta: true });
}

async function handleFileOrSelectChange(target) {
  const action = target.dataset.action;
  const state = getState();

  try {
    if (action === 'setup-field') {
      syncSetupField(target);
      return;
    }
    if (action === 'settings-field') {
      if (target.name && ['nama', 'area', 'kategori'].includes(target.name)) {
        settingsDraft[target.name] = target.value;
        refreshSettingsBannerPreview();
      }
      return;
    }
    if (action === 'settings-venue-change') {
      settingsDraft.venue_id = target.value || '';
      if (settingsDraft.venue_id) {
        settingsDraft.pakai_nomor_meja = false;
      }
      renderApp();
      return;
    }
    if (action === 'settings-toggle-table') {
      settingsDraft.pakai_nomor_meja = Boolean(target.checked);
      const form = target.closest('form');
      const cnt = form?.querySelector('#set-tbl-cnt');
      const dur = form?.querySelector('#set-tbl-dur');
      if (cnt) cnt.disabled = !target.checked;
      if (dur) dur.disabled = !target.checked;
      return;
    }
    if (action === 'mp-sort') {
      state.marketplaceFilter.sortBy = target.value;
      state.marketplaceFilter.page = 1;
      renderApp();
      return;
    }
    if (action === 'reg-role-radio') {
      const form = target.closest('form');
      form?.querySelectorAll('label.chip').forEach((lbl) => {
        lbl.classList.toggle('is-active', lbl.querySelector('input')?.checked);
      });
      return;
    }
    if (action === 'co-arrival-time') {
      checkoutDraft.arrivalTime = target.value;
      checkoutDraft.selectedTableId = null;
      renderApp();
      return;
    }
    if (action === 'co-preorder-dt') {
      checkoutDraft.pickupDateTime = target.value;
      return;
    }
    if (action === 'upload-payment-proof') {
      const file = target.files?.[0];
      if (!file) return;
      const orderId = target.dataset.orderId;
      await withSubmitLock(`proof-${orderId}`, async () => {
        const dataUrl = await processImageUpload(file, { maxWidth: 960 });
        const ord = await uploadPaymentProof(orderId, dataUrl);
        target.value = '';
        if (state.soundEnabled) playNotificationChime();
        addToast(`Bukti bayar #${ord.kode} diunggah! Menunggu konfirmasi toko.`, 'ok');
      });
      return;
    }
    if (action === 'setup-upload-logo') {
      const file = target.files?.[0];
      if (!file) return;
      await withSubmitLock('upload-setup-logo', async () => {
        setupDraft.logo_url = await processImageUpload(file, { maxWidth: 800 });
        addToast('Logo toko siap disimpan.', 'ok');
      });
      return;
    }
    if (action === 'setup-upload-banner') {
      const file = target.files?.[0];
      if (!file) return;
      await withSubmitLock('upload-setup-banner', async () => {
        setupDraft.foto_url = await processImageUpload(file, { maxWidth: 1080 });
        addToast('Banner toko siap disimpan.', 'ok');
      });
      return;
    }
    if (action === 'owner-prod-toggle') {
      const profile = getCurrentProfile();
      const prod = state.db.products.find((p) => p.id === target.dataset.productId);
      if (prod && profile?.store) {
        const saved = await saveProductWithCost(profile.store.id, {
          ...prod,
          aktif: target.checked,
        });
        addToast(`${saved.nama} ${saved.aktif ? 'ditampilkan' : 'disembunyikan'} di toko & POS.`);
        renderApp();
      }
      return;
    }
    if (action === 'owner-prod-upload') {
      const file = target.files?.[0];
      if (!file) return;
      await withSubmitLock('upload-prod-photo', async () => {
        productFormDraft.foto_url = await processImageUpload(file, { maxWidth: 800 });
        addToast('Foto produk siap disimpan.', 'ok');
      });
      return;
    }
    if (action === 'settings-upload') {
      const file = target.files?.[0];
      if (!file) return;
      const field = target.dataset.field;
      await withSubmitLock(`upload-settings-${field}`, async () => {
        settingsDraft[field] = await processImageUpload(file, { maxWidth: 960 });
        addToast('Gambar siap disimpan di Pengaturan Toko.', 'ok');
      });
      return;
    }
    if (action === 'rep-date-start') {
      reportFilterDraft.customStart = target.value;
      const profile = getCurrentProfile();
      if (profile?.store && reportFilterDraft.customEnd) {
        await prepareStoreReport(profile.store.id, reportFilterDraft);
      }
      renderApp();
      return;
    }
    if (action === 'rep-date-end') {
      reportFilterDraft.customEnd = target.value;
      const profile = getCurrentProfile();
      if (profile?.store && reportFilterDraft.customStart) {
        await prepareStoreReport(profile.store.id, reportFilterDraft);
      }
      renderApp();
      return;
    }
    if (action === 'sim-product') {
      const profile = getCurrentProfile();
      const prod = profile?.store
        ? fetchOwnerProducts(profile.store.id).find((p) => p.id === target.value)
        : null;
      if (profile?.store && prod) {
        await prepareProductAvgVolume(profile.store.id, prod.id);
        const rep = getStoreReport(profile.store.id, { period: '30d' });
        syncSimulationForProduct(profile.store.id, prod, rep.totalMonthlyExpenses || 3000000);
        renderApp();
      }
      return;
    }
    if (action === 'pos-table') {
      state.posCart.tableId = target.value || null;
      return;
    }
    if (action === 'pos-confirm-digital') {
      state.posCart.confirmedDigital = target.checked;
      renderApp();
    }
  } catch (err) {
    addToast(err.message || 'Gagal memproses file.', 'err');
  }
}

async function handleFormSubmit(e) {
  const form = e.target;
  e.preventDefault();

  try {
    if (form.id === 'login-form') {
      await withSubmitLock('login-form', async () => {
        const fd = new FormData(form);
        const profile = await signInWithWa({
          noWa: String(fd.get('noWa') || ''),
          password: String(fd.get('password') || ''),
        });
        const nextPath = form.dataset.redirect || defaultRouteForRole(profile.role, profile.store);
        await runWithContextualSkeleton(nextPath, () => prepareDataForPath(nextPath));
        addToast(`Selamat datang kembali, ${profile.nama}!`, 'ok');
        navigate(nextPath);
      });
      return;
    }

    if (form.id === 'register-form') {
      await withSubmitLock('register-form', async () => {
        const fd = new FormData(form);
        const profile = await signUpAccount({
          nama: String(fd.get('nama') || ''),
          noWa: String(fd.get('noWa') || ''),
          password: String(fd.get('password') || ''),
          role: String(fd.get('role') || 'customer'),
          consent: Boolean(fd.get('consent')),
        });
        const nextPath = profile.role === 'owner' ? '/owner/setup' : (form.dataset.redirect || '/kedai');
        await runWithContextualSkeleton(nextPath, () => prepareDataForPath(nextPath));
        addToast(`Akun ${profile.nama} berhasil dibuat!`, 'ok');
        navigate(nextPath);
      });
      return;
    }

    if (form.id === 'profile-update-form') {
      const fd = new FormData(form);
      await updateProfileName(String(fd.get('nama') || ''));
      addToast('Nama profil berhasil diperbarui.', 'ok');
      renderApp();
      return;
    }

    if (form.id === 'owner-setup-form') {
      await withSubmitLock('owner-setup-form', async () => {
        const fd = new FormData(form);
        const venueId = String(fd.get('venue_id') || '') || null;
        const pakaiMeja = venueId ? false : Boolean(fd.get('pakai_nomor_meja'));
        const store = await registerOrUpdateOwnerStore({
          nama: String(fd.get('nama') || ''),
          kategori: String(fd.get('kategori') || 'makanan_berat'),
          deskripsi: String(fd.get('deskripsi') || ''),
          alamat: String(fd.get('alamat') || ''),
          area: String(fd.get('area') || ''),
          maps_url: String(fd.get('maps_url') || ''),
          logo_url: setupDraft.logo_url,
          foto_url: setupDraft.foto_url,
          mode_toko: String(fd.get('mode_toko') || 'public'),
          venue_id: venueId,
          pakai_nomor_meja: pakaiMeja,
          table_count: pakaiMeja && fd.get('table_count') ? Number(fd.get('table_count')) : undefined,
          durasi_meja_menit: pakaiMeja && fd.get('durasi_meja_menit') ? Number(fd.get('durasi_meja_menit')) : 90,
        });
        addToast(
          store.mode_toko === 'private'
            ? 'Toko Private POS langsung aktif!'
            : 'Toko dikirim ke antrean verifikasi Admin!',
          'ok'
        );
        navigate('/owner/dashboard');
      });
      return;
    }

    if (form.dataset.action === 'submit-review-form') {
      const fd = new FormData(form);
      await submitReview({
        orderId: form.dataset.orderId,
        storeId: form.dataset.storeId,
        rating: Number(fd.get('rating')),
        komentar: String(fd.get('komentar') || ''),
      });
      uiState.openReviewOrderId = null;
      addToast('Terima kasih! Ulasan kamu sudah tampil di halaman toko.', 'ok');
      renderApp();
      return;
    }

    if (form.id === 'owner-product-form') {
      await withSubmitLock('owner-product-form', async () => {
        const profile = getCurrentProfile();
        if (!profile?.store) return;
        const fd = new FormData(form);
        const saved = await saveProductWithCost(profile.store.id, {
          id: productFormDraft.id,
          nama: String(fd.get('nama') || ''),
          kategori: String(fd.get('kategori') || ''),
          harga: Number(fd.get('harga')),
          hpp: Number(fd.get('hpp')),
          stok: Number(fd.get('stok')),
          ambang_stok: Number(fd.get('ambang_stok') || 5),
          foto_url: productFormDraft.foto_url,
          aktif: Boolean(fd.get('aktif')),
        });
        addToast(`Menu "${saved.nama}" berhasil disimpan.`, 'ok');
        Object.assign(productFormDraft, {
          id: null,
          nama: '',
          kategori: 'Menu Utama',
          harga: '',
          hpp: '',
          stok: '',
          ambang_stok: 5,
          foto_url: '',
          aktif: true,
        });
      });
      return;
    }

    if (form.id === 'owner-settings-form') {
      await withSubmitLock('owner-settings-form', async () => {
        const profile = getCurrentProfile();
        if (!profile?.store) return;
        const fd = new FormData(form);
        const openTime = String(fd.get('jam_buka_open') || '09:00');
        const closeTime = String(fd.get('jam_buka_close') || '21:00');
        const jamBuka = {};
        for (let d = 0; d <= 6; d++) {
          jamBuka[String(d)] = { open: openTime, close: closeTime, closed: false };
        }

        if (profile.store.logo_url && !settingsDraft.logo_url) {
          throw new Error('Logo toko wajib diisi. Pilih gambar logo pengganti sebelum menyimpan.');
        }

        const updatedStore = await registerOrUpdateOwnerStore({
          nama: String(fd.get('nama') || ''),
          kategori: String(fd.get('kategori') || 'makanan_berat'),
          deskripsi: String(fd.get('deskripsi') || ''),
          alamat: String(fd.get('alamat') || ''),
          area: String(fd.get('area') || ''),
          maps_url: String(fd.get('maps_url') || ''),
          logo_url: settingsDraft.logo_url !== undefined ? settingsDraft.logo_url : profile.store.logo_url,
          foto_url: settingsDraft.foto_url !== undefined ? settingsDraft.foto_url : profile.store.foto_url,
          allowPlaceholderLogo: !profile.store.logo_url,
          venue_id: String(fd.get('venue_id') || '') || null,
          mode_toko: String(fd.get('mode_toko') || 'public'),
          metode_aktif: {
            take_away: Boolean(fd.get('mode_take_away')),
            dine_in: Boolean(fd.get('mode_dine_in')),
            pre_order: Boolean(fd.get('mode_pre_order')),
          },
          jam_buka: jamBuka,
          pakai_nomor_meja: Boolean(fd.get('pakai_nomor_meja')),
          table_count: fd.get('table_count') ? Number(fd.get('table_count')) : undefined,
          durasi_meja_menit: fd.get('durasi_meja_menit') ? Number(fd.get('durasi_meja_menit')) : 90,
        });

        await saveStorePaymentSettings(updatedStore.id, {
          metodeAktif: {
            tunai: Boolean(fd.get('pay_tunai')),
            qris: Boolean(fd.get('pay_qris')),
            transfer: Boolean(fd.get('pay_transfer')),
          },
          qrisUrl: settingsDraft.qris_url,
          namaMerchant: String(fd.get('nama_merchant') || ''),
          bank: String(fd.get('bank') || ''),
          noRekening: String(fd.get('no_rekening') || ''),
          atasNama: String(fd.get('atas_nama') || ''),
        });

        const pinVal = String(fd.get('pin') || '').trim();
        if (pinVal) {
          await setStorePin(updatedStore.id, pinVal);
        }

        Object.assign(settingsDraft, {
          storeId: null,
          nama: undefined,
          area: undefined,
          kategori: undefined,
          pakai_nomor_meja: undefined,
        });
        addToast('Semua pengaturan toko & pembayaran berhasil disimpan!', 'ok');
      });
      return;
    }

    if (form.id === 'owner-expense-form') {
      await withSubmitLock('owner-expense-form', async () => {
        const profile = getCurrentProfile();
        if (!profile?.store) return;
        const fd = new FormData(form);
        await createExpense(profile.store.id, {
          nama: String(fd.get('nama') || ''),
          nominal: Number(fd.get('nominal')),
          tanggal: String(fd.get('tanggal') || ''),
        });
        addToast('Biaya operasional ditambahkan.', 'ok');
      });
      return;
    }

    if (form.id === 'reject-proof-form') {
      const fd = new FormData(form);
      const ord = await rejectPaymentProof(form.dataset.orderId, String(fd.get('alasan') || ''));
      closeModal();
      addToast(`Bukti bayar #${ord.kode} ditolak. Pelanggan diminta mengunggah ulang.`);
      renderApp();
      return;
    }

    if (form.id === 'reject-order-form') {
      const fd = new FormData(form);
      const ord = await updateOrderStatus(form.dataset.orderId, 'rejected', String(fd.get('alasan') || ''));
      closeModal();
      addToast(`Pesanan #${ord.kode} ditolak dan stok dikembalikan.`);
      renderApp();
      return;
    }

    if (form.id === 'quick-msg-form') {
      const profile = getCurrentProfile();
      if (!profile?.store) return;
      const fd = new FormData(form);
      const count = await sendQuickMessage(profile.store.id, String(fd.get('pesan') || ''), form.dataset.orderId || null);
      closeModal();
      addToast(`Pesan cepat dikirim ke ${count} pesanan aktif.`, 'ok');
      renderApp();
      return;
    }

    if (form.id === 'pos-pin-unlock-form') {
      await withSubmitLock('pos-pin-unlock-form', async () => {
        const profile = getCurrentProfile();
        if (!profile?.store) return;
        const fd = new FormData(form);
        const ok = await verifyStorePin(profile.store.id, String(fd.get('pin') || ''));
        if (!ok) throw new Error('PIN Mode Kasir salah. (Demo PIN: 1234)');
        closeModal();
        addToast('Mode Kasir dibuka.', 'ok');
        navigate('/pos');
      });
      return;
    }

    if (form.id === 'pos-exit-form') {
      const fd = new FormData(form);
      await lockPosModeWithOwnerPassword(String(fd.get('password') || ''));
      closeModal();
      addToast('Kembali ke Dashboard Merchant.', 'ok');
      navigate('/owner/dashboard');
      return;
    }

    if (form.id === 'admin-verify-form') {
      e.preventDefault();
      return;
    }

    if (form.id === 'admin-venue-form') {
      await withSubmitLock('admin-venue-form', async () => {
        const fd = new FormData(form);
        const venue = await adminSaveVenue({
          id: adminVenueDraft.id,
          nama: String(fd.get('nama') || ''),
          alamat: String(fd.get('alamat') || ''),
          area: String(fd.get('area') || ''),
          maps_url: String(fd.get('maps_url') || ''),
          tableCount: 6,
        });
        Object.assign(adminVenueDraft, { id: null, nama: '', alamat: '', area: '', maps_url: '', tableCount: 8 });
        addToast(`Foodcourt "${venue.nama}" disimpan.`, 'ok');
      });
    }
  } catch (err) {
    addToast(err.message || 'Gagal memproses formulir.', 'err');
  }
}

function applyHeroActUpdate() {
  const centerPhone = document.getElementById('hero-center-phone');
  const centerLabel = document.getElementById('hero-center-label');
  const centerBody = document.getElementById('hero-center-body');
  if (!centerPhone || !centerLabel || !centerBody) return;

  const scene = renderHeroCenterPhoneContent(heroStageState.act % 4);
  centerPhone.classList.remove('theme-red', 'theme-sky', 'theme-cream', 'theme-amber');
  centerPhone.classList.add(scene.themeClass);
  centerLabel.textContent = scene.label;
  centerBody.innerHTML = scene.html;

  document.querySelectorAll('.stage-tab-pill[data-act]').forEach((btn) => {
    btn.classList.toggle('is-active', Number(btn.dataset.act) === heroStageState.act % 4);
  });
}

function startHeroMotionLoop() {
  const prefersReduced = typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
  if (prefersReduced) {
    heroStageState.paused = true;
    return;
  }
  setInterval(() => {
    if (heroStageState.paused || document.hidden) return;
    if (getState().route !== '/') return;
    heroStageState.act = (heroStageState.act + 1) % 4;
    applyHeroActUpdate();
  }, 2800);
}

let lastObservedPath = '/';

function canonicalizeCurrentLocation() {
  const route = parseRoute();
  const target = `${route.cleanPath}${route.search}${route.hash}`;
  const current = `${window.location.pathname}${window.location.search}${window.location.hash}`;
  if (current !== target) window.history.replaceState(null, '', target);
}

async function handleLocationNavigation() {
  canonicalizeCurrentLocation();
  closeModal();
  const state = getState();
  const nextPath = parseRoute().path;
  const prevPath = lastObservedPath;
  lastObservedPath = nextPath;

  const crossedWorkspace = workspaceOf(prevPath) !== workspaceOf(nextPath);
  const insideDashboardOrAdmin = nextPath.startsWith('/owner') || nextPath.startsWith('/admin');
  const needsContextualSkeleton =
    !state.authTransitioning &&
    !state.bootLoading &&
    (crossedWorkspace || (insideDashboardOrAdmin && prevPath !== nextPath));

  if (needsContextualSkeleton) {
    await runWithContextualSkeleton(nextPath, () => prepareDataForPath(nextPath));
  } else {
    state.routeError = null;
    renderApp();
  }
}

let scrollRevealObserver = null;
let scrollParallaxRaf = 0;
let scrollParallaxBound = false;

const REVEAL_SELECTOR = '.scroll-reveal, .reveal-pop, .reveal-slide-l, .reveal-slide-r, .reveal-wiggle';

function isReducedMotionPreferred() {
  return (
    typeof window !== 'undefined' &&
    typeof window.matchMedia === 'function' &&
    window.matchMedia('(prefers-reduced-motion: reduce)').matches
  );
}

function update2dParallax() {
  scrollParallaxRaf = 0;
  if (typeof document === 'undefined' || isReducedMotionPreferred()) return;
  const vh = (typeof window !== 'undefined' && window.innerHeight) || 800;
  document.querySelectorAll('[data-parallax-2d]').forEach((el) => {
    if (typeof el.getBoundingClientRect !== 'function' || !el.style) return;
    const rect = el.getBoundingClientRect();
    const center = rect.top + rect.height * 0.5;
    const norm = Math.max(-1, Math.min(1, (vh * 0.5 - center) / (vh * 0.72)));
    el.style.setProperty('--scroll-p', norm.toFixed(3));
  });
}

function bindScrollParallaxOnce() {
  if (scrollParallaxBound || typeof window === 'undefined') return;
  scrollParallaxBound = true;
  window.addEventListener(
    'scroll',
    () => {
      if (scrollParallaxRaf || typeof requestAnimationFrame !== 'function') return;
      scrollParallaxRaf = requestAnimationFrame(update2dParallax);
    },
    { passive: true }
  );
}

function animateCounterElement(el) {
  if (!el || el.dataset?.counted === '1') return;
  const target = Number(el.dataset?.countTo);
  if (!Number.isFinite(target) || target < 0) return;
  el.dataset.counted = '1';

  if (isReducedMotionPreferred() || typeof requestAnimationFrame !== 'function' || target <= 1) {
    el.textContent = String(target);
    return;
  }

  const startTime = typeof performance !== 'undefined' ? performance.now() : Date.now();
  const duration = 420;
  const step = (now) => {
    const t = typeof now === 'number' ? now : Date.now();
    const elapsed = Math.max(0, t - startTime);
    const progress = Math.min(1, elapsed / duration);
    const eased = 1 - Math.pow(1 - progress, 3);
    el.textContent = String(Math.round(target * eased));
    if (progress < 1) {
      requestAnimationFrame(step);
    } else {
      el.textContent = String(target);
    }
  };
  requestAnimationFrame(step);
}

function observeVisualEffects() {
  if (typeof document === 'undefined') return;
  if (scrollRevealObserver && typeof scrollRevealObserver.disconnect === 'function') {
    scrollRevealObserver.disconnect();
  }

  const reveals = Array.from(document.querySelectorAll(REVEAL_SELECTOR));
  const counters = Array.from(document.querySelectorAll('[data-count-to]'));
  const vh = (typeof window !== 'undefined' && window.innerHeight) || 900;

  if (isReducedMotionPreferred() || typeof IntersectionObserver === 'undefined') {
    reveals.forEach((el) => el.classList.add('is-revealed'));
    counters.forEach((el) => animateCounterElement(el));
    update2dParallax();
    return;
  }

  const pendingTargets = new Set();
  reveals.forEach((el) => {
    const top = typeof el.getBoundingClientRect === 'function' ? el.getBoundingClientRect().top : 0;
    if (top < vh * 0.94) {
      el.classList.add('is-revealed');
    } else {
      pendingTargets.add(el);
    }
  });

  counters.forEach((el) => {
    const top = typeof el.getBoundingClientRect === 'function' ? el.getBoundingClientRect().top : 0;
    if (top < vh * 0.96) {
      animateCounterElement(el);
    } else {
      pendingTargets.add(el);
    }
  });

  if (pendingTargets.size > 0) {
    scrollRevealObserver = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (!entry.isIntersecting) return;
          const target = entry.target;
          target.classList?.add('is-revealed');
          if (target.dataset?.countTo !== undefined) {
            animateCounterElement(target);
          }
          scrollRevealObserver?.unobserve(target);
        });
      },
      { threshold: 0.08, rootMargin: '0px 0px -24px 0px' }
    );
    pendingTargets.forEach((el) => scrollRevealObserver.observe(el));
  }

  update2dParallax();
}

async function init() {
  const state = getState();
  const wantsLive = typeof window !== 'undefined' && Boolean(window.FINDINEER_USE_SUPABASE);
  const allowDemoFallback =
    typeof window !== 'undefined' && window.FINDINEER_ALLOW_DEMO_FALLBACK === true;

  lastObservedPath = parseRoute().path;
  initThemeListener(renderApp);
  canonicalizeCurrentLocation();
  window.addEventListener('popstate', handleLocationNavigation);
  window.addEventListener('hashchange', handleLocationNavigation);
  window.addEventListener('beforeunload', cleanupRealtime);
  subscribe(renderApp);
  bindEvents();

  if (wantsLive) {
    state.bootLoading = true;
    renderApp();
  } else {
    state.bootLoading = false;
  }

  const liveOk = await bootstrapLive();
  if (wantsLive) {
    BACKEND_INTEGRATION_STATUS.mode = liveOk
      ? 'live-supabase'
      : allowDemoFallback
        ? 'frontend-demo'
        : 'backend-unavailable';
    if (!liveOk && !allowDemoFallback) {
      state.bootLoading = false;
      state.routeError = 'Tidak dapat tersambung ke Supabase. Periksa konfigurasi dan status backend, lalu muat ulang halaman.';
      renderApp();
      return;
    }
    if (!liveOk) addToast('Gagal menyambung Supabase. Memakai data demo.', 'err');
  }
  state.bootLoading = false;
  renderApp();
  startHeroMotionLoop();
  bindScrollParallaxOnce();

  setInterval(() => {
    sweepExpiredPayments().catch(() => {});
  }, 5 * 60 * 1000);
}

init();
