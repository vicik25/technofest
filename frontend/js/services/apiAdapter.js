/**
 * apiAdapter.js — Frontend Integration Contract matching backend/api.js.
 * Routes to liveBackend.js (Supabase) when FINDINEER_USE_SUPABASE is active,
 * or executes deterministic local demo mutations in state.db otherwise.
 */

import { getState, persistDb, persistSession, persistCart, persistFavorites } from '../state.js';
import {
  dataUrlToFile,
  isStoreOpenNow,
  isValidGoogleMapsUrl,
  normalizeWaNumber,
  slugify,
  todayDateStr,
} from '../utils.js';
import {
  getLiveMyOrders,
  getLiveNotifications,
  getLivePaymentInfo,
  getLiveProfile,
  getLiveStoreDetail,
  getLiveStoreOrders,
  getLiveStores,
  getLiveTables,
  getLiveVenues,
  getLiveOwnerProducts,
  getLiveReport,
  getLiveProductAvgVolume,
  getLiveSimulationTracking,
  isLive,
  liveAdminSaveVenue,
  liveAdminToggleReview,
  liveAdminVerifyStore,
  liveApplySimulationPriceChanges,
  liveConfirmPayment,
  liveCreateExpense,
  liveCreateOrder,
  liveCreatePosOrder,
  liveDemoLogin,
  liveEnsureReport,
  liveFetchProductAvgVolume,
  liveLockPosWithOwnerPassword,
  liveLoadSimulationTracking,
  liveMarkAllNotificationsRead,
  liveMarkNotificationRead,
  liveRegisterOrUpdateStore,
  liveRejectPaymentProof,
  liveRunExpiry,
  liveSaveProduct,
  liveSaveSimulationScenario,
  liveSetSimulationAlertSettings,
  liveSaveStorePaymentSettings,
  liveSendQuickMessage,
  liveSetStorePin,
  liveSignIn,
  liveSignOut,
  liveSignUpAccount,
  liveSubmitReview,
  liveUpdateOrderStatus,
  liveUpdateProfileName,
  liveUploadPaymentProof,
  liveVerifyStorePin,
} from './liveBackend.js';

export const BACKEND_INTEGRATION_STATUS = {
  mode: typeof window !== 'undefined' && window.FINDINEER_USE_SUPABASE ? 'live-supabase' : 'frontend-demo',
  expectedBackendEntry: '../backend/api.js',
};

function makeId(prefix = 'id') {
  return `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
}

const sessionResetHooks = new Set();
let authActionSeq = 0;

export function registerSessionResetHook(fn) {
  if (typeof fn === 'function') sessionResetHooks.add(fn);
}

function runSessionResetHooks() {
  const state = getState();
  state.adminSelectedStoreId = null;
  state.adminTab = 'verification';
  state.mobileMenuOpen = false;
  for (const fn of sessionResetHooks) {
    try {
      fn();
    } catch {
      // Abaikan kegagalan reset draft minor
    }
  }
}

export function storeUsesTables(store) {
  return Boolean(store && !store.venue_id && store.pakai_nomor_meja);
}

function favoriteBucketKey() {
  const profile = getCurrentProfile();
  return profile?.id ? `u:${profile.id}` : 'guest';
}

export function getFavoriteStoreIds() {
  const state = getState();
  const list = state.favoritesByUser?.[favoriteBucketKey()];
  return Array.isArray(list) ? list : [];
}

export function isStoreFavorited(storeId) {
  return getFavoriteStoreIds().includes(storeId);
}

export function toggleFavoriteStore(storeId) {
  if (!storeId) return false;
  const state = getState();
  const key = favoriteBucketKey();
  const current = new Set(Array.isArray(state.favoritesByUser[key]) ? state.favoritesByUser[key] : []);
  let liked = false;
  if (current.has(storeId)) {
    current.delete(storeId);
    liked = false;
  } else {
    current.add(storeId);
    liked = true;
  }
  state.favoritesByUser = { ...state.favoritesByUser, [key]: [...current] };
  persistFavorites();
  return liked;
}

// ============================================================================
// AUTH & PROFILE
// ============================================================================

export function getCurrentProfile() {
  if (isLive()) return getLiveProfile();
  const { db, session } = getState();
  if (!session.userId) return null;
  const user = db.profiles.find((p) => p.id === session.userId);
  if (!user) return null;
  let store = null;
  if (user.role === 'owner') {
    store = db.stores.find((s) => s.owner_id === user.id) || null;
  }
  return { ...user, store };
}

export async function signInWithWa({ noWa, password }) {
  const seq = ++authActionSeq;
  const normalized = normalizeWaNumber(noWa);
  if (!password) throw new Error('Kata sandi wajib diisi.');
  runSessionResetHooks();
  if (isLive()) {
    const profile = await liveSignIn({ noWa: normalized, password });
    return seq === authActionSeq ? profile : getCurrentProfile();
  }
  const state = getState();
  const user = state.db.profiles.find((p) => p.no_wa === normalized);
  if (!user || user.password !== password) {
    throw new Error('Nomor WhatsApp atau kata sandi tidak cocok.');
  }
  state.session.userId = user.id;
  state.session.posUnlockedStoreId = null;
  persistSession();
  return getCurrentProfile();
}

export async function demoQuickLogin(roleOrOpts) {
  const seq = ++authActionSeq;
  const opts = typeof roleOrOpts === 'string' ? { role: roleOrOpts } : (roleOrOpts || {});
  const { role, noWa } = opts;
  runSessionResetHooks();
  if (isLive()) {
    if (typeof window === 'undefined' || window.FINDINEER_ENABLE_DEMO_TOOLS !== true) {
      throw new Error('Login akun demo dinonaktifkan saat Supabase live digunakan.');
    }
    const profile = await liveDemoLogin(role);
    return seq === authActionSeq ? profile : getCurrentProfile();
  }
  const state = getState();
  const normalizedWa = noWa ? normalizeWaNumber(noWa) : null;
  const target = normalizedWa
    ? state.db.profiles.find((p) => p.no_wa === normalizedWa)
    : state.db.profiles.find((p) => p.role === role);
  if (!target) throw new Error('Akun demo tidak ditemukan.');
  state.session.userId = target.id;
  state.session.posUnlockedStoreId = null;
  persistSession();
  return getCurrentProfile();
}

export async function signUpAccount({ nama, noWa, password, role = 'customer', consent = false }) {
  const cleanNama = (nama || '').trim();
  if (!cleanNama) throw new Error('Nama lengkap wajib diisi.');
  if (!password || password.length < 8) {
    throw new Error('Kata sandi minimal 8 karakter.');
  }
  if (!['customer', 'owner'].includes(role)) {
    throw new Error('Peran pendaftaran hanya Pelanggan atau Pemilik UMKM.');
  }
  if (!consent) {
    throw new Error('Centang persetujuan penggunaan nomor WhatsApp untuk notifikasi pesanan.');
  }
  const normalized = normalizeWaNumber(noWa);
  if (isLive()) {
    return liveSignUpAccount({ nama: cleanNama, noWa: normalized, password, role });
  }
  const state = getState();
  if (state.db.profiles.some((p) => p.no_wa === normalized)) {
    throw new Error('Nomor WhatsApp ini sudah terdaftar. Silakan masuk.');
  }
  const newUser = {
    id: makeId('usr'),
    nama: cleanNama,
    no_wa: normalized,
    role,
    password,
  };
  state.db.profiles.push(newUser);
  state.session.userId = newUser.id;
  state.session.posUnlockedStoreId = null;
  persistDb();
  persistSession();
  return getCurrentProfile();
}

export async function updateProfileName(nama) {
  const clean = (nama || '').trim();
  if (!clean) throw new Error('Nama lengkap tidak boleh kosong.');
  if (isLive()) return liveUpdateProfileName(clean);
  const state = getState();
  const user = state.db.profiles.find((p) => p.id === state.session.userId);
  if (!user) throw new Error('Sesi pengguna tidak ditemukan.');
  user.nama = clean;
  persistDb();
  return getCurrentProfile();
}

export async function signOut() {
  ++authActionSeq;
  runSessionResetHooks();
  if (isLive()) {
    await liveSignOut();
    return;
  }
  const state = getState();
  state.session.userId = null;
  state.session.posUnlockedStoreId = null;
  persistSession();
}

// ============================================================================
// OWNER SETUP & SETTINGS
// ============================================================================

export async function registerOrUpdateOwnerStore(input) {
  if (isLive()) return liveRegisterOrUpdateStore(input);
  const state = getState();
  const profile = getCurrentProfile();
  if (!profile || profile.role !== 'owner') {
    throw new Error('Hanya pemilik UMKM yang dapat mengatur toko.');
  }

  const nama = (input.nama || '').trim();
  const kategori = input.kategori;
  const deskripsi = (input.deskripsi || '').trim();
  const alamat = (input.alamat || '').trim();
  const area = (input.area || '').trim();
  const mapsUrl = (input.maps_url || '').trim();

  if (!nama) throw new Error('Nama toko wajib diisi.');
  if (!['makanan_berat', 'kopi_minuman', 'jajanan_kue'].includes(kategori)) {
    throw new Error('Pilih kategori kuliner yang valid.');
  }
  if (!deskripsi || deskripsi.length > 300) {
    throw new Error('Deskripsi toko wajib diisi (maksimal 300 karakter).');
  }
  if (!alamat) throw new Error('Alamat lengkap toko wajib diisi.');
  if (!area) throw new Error('Nama kecamatan/area wajib diisi (ditampilkan di kartu toko).');
  if (!isValidGoogleMapsUrl(mapsUrl)) {
    throw new Error('Link Google Maps wajib menggunakan HTTPS dari domain Google Maps (google.com/maps atau maps.app.goo.gl).');
  }

  const existing = state.db.stores.find((s) => s.owner_id === profile.id);
  const finalLogo = input.logo_url !== undefined ? input.logo_url : existing?.logo_url || '';
  if (!finalLogo && !input.allowPlaceholderLogo) {
    throw new Error('Logo toko wajib diunggah.');
  }

  const desiredSlug = slugify(input.slug || nama);
  const slugConflict = state.db.stores.some(
    (s) => s.slug === desiredSlug && (!existing || s.id !== existing.id)
  );
  if (slugConflict) {
    throw new Error(`Alamat /store/${desiredSlug} sudah digunakan toko lain. Gunakan nama berbeda.`);
  }

  const modeToko = input.mode_toko === 'private' ? 'private' : 'public';
  const venueId = input.venue_id || null;
  const pakaiNomorMeja = venueId ? false : Boolean(input.pakai_nomor_meja);
  const durasiMejaMenit = Math.max(15, Number(input.durasi_meja_menit) || 90);

  const syncDemoTables = (storeId, enabled, tableCount) => {
    state.db.storeTables = state.db.storeTables.filter((t) => t.store_id !== storeId);
    if (!enabled) return;
    const count = Math.max(1, Math.min(40, Number(tableCount) || 8));
    for (let i = 1; i <= count; i++) {
      state.db.storeTables.push({
        id: `${storeId}-tbl-${i}`,
        venue_id: null,
        store_id: storeId,
        nomor: i,
        kapasitas: 4,
        aktif: true,
      });
    }
  };

  if (!existing) {
    const newStoreId = makeId('store');
    const newStore = {
      id: newStoreId,
      owner_id: profile.id,
      venue_id: venueId,
      slug: desiredSlug,
      nama,
      kategori,
      deskripsi,
      alamat,
      area,
      maps_url: mapsUrl,
      logo_url: finalLogo,
      foto_url: input.foto_url || '',
      jam_buka: input.jam_buka || {
        '0': { open: '09:00', close: '21:00', closed: false },
        '1': { open: '09:00', close: '21:00', closed: false },
        '2': { open: '09:00', close: '21:00', closed: false },
        '3': { open: '09:00', close: '21:00', closed: false },
        '4': { open: '09:00', close: '21:00', closed: false },
        '5': { open: '09:00', close: '21:00', closed: false },
        '6': { open: '09:00', close: '21:00', closed: false },
      },
      mode_toko: modeToko,
      status_verifikasi: modeToko === 'private' ? 'approved' : 'pending',
      alasan_tolak: null,
      pakai_nomor_meja: pakaiNomorMeja,
      durasi_meja_menit: durasiMejaMenit,
      metode_aktif: input.metode_aktif || { take_away: true, dine_in: true, pre_order: false },
      metode_bayar_aktif: { tunai: true, qris: false, transfer: false },
      preorder_min_jam: Number(input.preorder_min_jam) || 24,
      rating_avg: 0,
      rating_count: 0,
      created_at: new Date().toISOString(),
    };
    state.db.stores.push(newStore);
    state.db.storeSecrets[newStoreId] = input.pin || '1234';
    syncDemoTables(newStoreId, pakaiNomorMeja, input.table_count);
    persistDb();
    return newStore;
  }

  let nextVerification = existing.status_verifikasi;
  if (modeToko === 'private') {
    nextVerification = 'approved';
  } else if (existing.mode_toko === 'private' && modeToko === 'public') {
    nextVerification = 'pending';
  } else if (existing.status_verifikasi === 'rejected' && modeToko === 'public') {
    nextVerification = 'pending';
  }

  Object.assign(existing, {
    nama,
    slug: desiredSlug,
    kategori,
    deskripsi,
    alamat,
    area,
    maps_url: mapsUrl,
    logo_url: input.logo_url !== undefined ? input.logo_url : existing.logo_url,
    foto_url: input.foto_url !== undefined ? input.foto_url : existing.foto_url,
    venue_id: venueId,
    mode_toko: modeToko,
    status_verifikasi: nextVerification,
    pakai_nomor_meja: pakaiNomorMeja,
    durasi_meja_menit: durasiMejaMenit,
    metode_aktif: input.metode_aktif || existing.metode_aktif,
    jam_buka: input.jam_buka || existing.jam_buka,
    preorder_min_jam: Math.max(1, Number(input.preorder_min_jam) || 24),
  });

  syncDemoTables(existing.id, !venueId && existing.pakai_nomor_meja, input.table_count);

  persistDb();
  return existing;
}

export function getStorePaymentInfo(storeId) {
  if (isLive()) return getLivePaymentInfo(storeId);
  const { db } = getState();
  return db.storePaymentInfo[storeId] || null;
}

export async function saveStorePaymentSettings(storeId, input) {
  if (isLive()) return liveSaveStorePaymentSettings(storeId, input);
  const state = getState();
  const store = state.db.stores.find((s) => s.id === storeId);
  if (!store) throw new Error('Toko tidak ditemukan.');

  const metodeAktif = {
    tunai: Boolean(input.metodeAktif?.tunai),
    qris: Boolean(input.metodeAktif?.qris),
    transfer: Boolean(input.metodeAktif?.transfer),
  };

  if (!metodeAktif.tunai && !metodeAktif.qris && !metodeAktif.transfer) {
    throw new Error('Aktifkan minimal satu metode pembayaran.');
  }
  if (metodeAktif.qris && !input.qrisUrl) {
    throw new Error('Unggah gambar QRIS terlebih dahulu sebelum mengaktifkan QRIS.');
  }
  if (metodeAktif.transfer && !(input.bank?.trim() && input.noRekening?.trim() && input.atasNama?.trim())) {
    throw new Error('Lengkapi nama bank, nomor rekening, dan atas nama sebelum mengaktifkan transfer.');
  }

  store.metode_bayar_aktif = metodeAktif;
  state.db.storePaymentInfo[storeId] = {
    store_id: storeId,
    qris_url: input.qrisUrl || null,
    nama_merchant: input.namaMerchant?.trim() || store.nama,
    bank: input.bank?.trim() || null,
    no_rekening: input.noRekening?.trim() || null,
    atas_nama: input.atasNama?.trim() || null,
  };
  persistDb();
  return state.db.storePaymentInfo[storeId];
}

export function setStorePin(storeId, pin) {
  const clean = String(pin || '').trim();
  if (!/^[0-9]{4,6}$/.test(clean)) {
    throw new Error('PIN Mode Kasir harus 4 hingga 6 digit angka.');
  }
  if (isLive()) return liveSetStorePin(storeId, clean);
  const state = getState();
  state.db.storeSecrets[storeId] = clean;
  persistDb();
}

export function verifyStorePin(storeId, pin) {
  if (isLive()) return liveVerifyStorePin(storeId, pin);
  const state = getState();
  const expected = state.db.storeSecrets[storeId] || '1234';
  if (String(pin || '').trim() !== expected) {
    return false;
  }
  state.session.posUnlockedStoreId = storeId;
  persistSession();
  return true;
}

export function lockPosModeWithOwnerPassword(password) {
  const state = getState();
  const profile = getCurrentProfile();
  if (!profile || profile.role !== 'owner') {
    throw new Error('Sesi pemilik tidak valid.');
  }
  if (isLive()) return liveLockPosWithOwnerPassword(password);
  if (profile.password !== password) {
    throw new Error('Kata sandi pemilik salah.');
  }
  state.session.posUnlockedStoreId = null;
  persistSession();
  return true;
}

// ============================================================================
// MARKETPLACE & STOREFRONTS
// ============================================================================

export function fetchVenues() {
  if (isLive()) return getLiveVenues();
  const { db } = getState();
  return db.venues.map((v) => {
    const venueStores = db.stores.filter(
      (s) => s.venue_id === v.id && s.mode_toko === 'public' && s.status_verifikasi === 'approved'
    );
    return {
      ...v,
      storeCount: venueStores.length,
      tableCount: 0,
    };
  });
}

export function fetchVenueDetail(slug) {
  if (isLive()) {
    const venue = getLiveVenues().find((v) => v.slug === slug);
    if (!venue) return null;
    const stores = getLiveStores()
      .filter((s) => s.venue_id === venue.id)
      .sort((a, b) => (b.rating_avg || 0) - (a.rating_avg || 0));
    return { venue, stores };
  }
  const { db } = getState();
  const venue = db.venues.find((v) => v.slug === slug);
  if (!venue) return null;
  const stores = db.stores
    .filter((s) => s.venue_id === venue.id && s.mode_toko === 'public' && s.status_verifikasi === 'approved')
    .sort((a, b) => b.rating_avg - a.rating_avg);
  return { venue, stores };
}

export function fetchMarketplaceStores({
  search = '',
  kategori = 'all',
  openOnly = false,
  sortBy = 'rating',
  page = 1,
  pageSize = 9,
} = {}) {
  if (isLive()) {
    const q = search.trim().toLowerCase();
    let list = getLiveStores().slice();

    if (kategori && kategori !== 'all') {
      list = list.filter((s) => s.kategori === kategori);
    }
    if (openOnly) {
      list = list.filter((s) => s.isOpenNow);
    }
    if (q) {
      list = list.filter((s) => {
        const detail = getLiveStoreDetail(s.slug);
        const products = detail?.products || [];
        return (
          (s.nama || '').toLowerCase().includes(q) ||
          (s.area || '').toLowerCase().includes(q) ||
          (s.deskripsi || '').toLowerCase().includes(q) ||
          (s.venue?.nama || '').toLowerCase().includes(q) ||
          products.some((p) => (p.nama || '').toLowerCase().includes(q))
        );
      });
    }

    if (sortBy === 'newest') {
      list.sort((a, b) => new Date(b.created_at || 0) - new Date(a.created_at || 0));
    } else if (sortBy === 'az') {
      list.sort((a, b) => (a.nama || '').localeCompare(b.nama || '', 'id'));
    } else {
      list.sort((a, b) => {
        const aHas = Number(a.rating_count || 0) > 0 ? 1 : 0;
        const bHas = Number(b.rating_count || 0) > 0 ? 1 : 0;
        if (bHas !== aHas) return bHas - aHas;
        return (Number(b.rating_avg || 0) - Number(a.rating_avg || 0)) || (Number(b.rating_count || 0) - Number(a.rating_count || 0));
      });
    }

    const liveTotal = list.length;
    const liveTotalPages = Math.max(1, Math.ceil(liveTotal / pageSize));
    const livePage = Math.min(Math.max(1, page), liveTotalPages);
    const liveStart = (livePage - 1) * pageSize;
    return {
      stores: list.slice(liveStart, liveStart + pageSize),
      total: liveTotal,
      page: livePage,
      totalPages: liveTotalPages,
    };
  }

  const { db } = getState();
  const q = search.trim().toLowerCase();

  let list = db.stores.filter(
    (s) => s.mode_toko === 'public' && s.status_verifikasi === 'approved'
  );

  if (kategori && kategori !== 'all') {
    list = list.filter((s) => s.kategori === kategori);
  }

  if (openOnly) {
    list = list.filter((s) => isStoreOpenNow(s.jam_buka));
  }

  if (q) {
    list = list.filter((s) => {
      const storeProducts = db.products.filter((p) => p.store_id === s.id && p.aktif);
      const matchStore =
        s.nama.toLowerCase().includes(q) ||
        s.area.toLowerCase().includes(q) ||
        s.deskripsi.toLowerCase().includes(q);
      const venue = s.venue_id ? db.venues.find((v) => v.id === s.venue_id) : null;
      const matchVenue = venue ? venue.nama.toLowerCase().includes(q) : false;
      const matchMenu = storeProducts.some((p) => p.nama.toLowerCase().includes(q));
      return matchStore || matchVenue || matchMenu;
    });
  }

  const enriched = list.map((s) => ({
    ...s,
    venue: s.venue_id ? db.venues.find((v) => v.id === s.venue_id) || null : null,
    isOpenNow: isStoreOpenNow(s.jam_buka),
  }));

  if (sortBy === 'newest') {
    enriched.sort((a, b) => new Date(b.created_at) - new Date(a.created_at));
  } else if (sortBy === 'az') {
    enriched.sort((a, b) => a.nama.localeCompare(b.nama, 'id'));
  } else {
    enriched.sort((a, b) => {
      const aHas = Number(a.rating_count || 0) > 0 ? 1 : 0;
      const bHas = Number(b.rating_count || 0) > 0 ? 1 : 0;
      if (bHas !== aHas) return bHas - aHas;
      return (Number(b.rating_avg || 0) - Number(a.rating_avg || 0)) || (Number(b.rating_count || 0) - Number(a.rating_count || 0));
    });
  }

  const total = enriched.length;
  const totalPages = Math.max(1, Math.ceil(total / pageSize));
  const safePage = Math.min(Math.max(1, page), totalPages);
  const start = (safePage - 1) * pageSize;
  const stores = enriched.slice(start, start + pageSize);

  return { stores, total, page: safePage, totalPages };
}

export function fetchFeaturedProducts(limit = 4) {
  const { db } = getState();
  const approvedPublicStores = db.stores
    .filter((s) => s.mode_toko === 'public' && s.status_verifikasi === 'approved')
    .map((s) => ({ ...s, isOpenNow: typeof s.isOpenNow === 'boolean' ? s.isOpenNow : isStoreOpenNow(s.jam_buka) }))
    .sort((a, b) => {
      const aHas = Number(a.rating_count || 0) > 0 ? 1 : 0;
      const bHas = Number(b.rating_count || 0) > 0 ? 1 : 0;
      if (bHas !== aHas) return bHas - aHas;
      return (Number(b.rating_avg || 0) - Number(a.rating_avg || 0)) || (Number(b.rating_count || 0) - Number(a.rating_count || 0));
    });

  const productsByStore = new Map();
  for (const store of approvedPublicStores) {
    const available = db.products.filter((p) => p.store_id === store.id && p.aktif && Number(p.stok) > 0);
    if (available.length > 0) {
      productsByStore.set(
        store.id,
        available.map((product) => ({ product, store }))
      );
    }
  }

  // Round-robin across verified public stores so all active stores can appear dynamically as inventory grows
  const selected = [];
  let round = 0;
  while (selected.length < limit) {
    let addedInRound = false;
    for (const store of approvedPublicStores) {
      if (selected.length >= limit) break;
      const bucket = productsByStore.get(store.id);
      if (bucket && bucket[round]) {
        selected.push(bucket[round]);
        addedInRound = true;
      }
    }
    if (!addedInRound) break;
    round += 1;
  }

  return selected;
}

export function fetchStoreDetail(slug) {
  if (isLive()) return getLiveStoreDetail(slug);
  const { db } = getState();
  const store = db.stores.find((s) => s.slug === slug);
  if (!store) return null;
  const venue = store.venue_id ? db.venues.find((v) => v.id === store.venue_id) || null : null;
  const products = db.products
    .filter((p) => p.store_id === store.id && p.aktif)
    .sort((a, b) => a.kategori.localeCompare(b.kategori) || a.nama.localeCompare(b.nama));
  const reviews = db.reviews
    .filter((r) => r.store_id === store.id && !r.disembunyikan)
    .sort((a, b) => new Date(b.created_at) - new Date(a.created_at));
  const tables = getStoreTablesForStore(store);

  return {
    store: {
      ...store,
      venue,
      isOpenNow: isStoreOpenNow(store.jam_buka),
    },
    products,
    reviews,
    tables,
  };
}

export function getStoreTablesForStore(store) {
  if (!storeUsesTables(store)) return [];
  if (isLive()) {
    return getLiveTables(store.id);
  }
  const { db } = getState();
  return db.storeTables
    .filter((t) => t.store_id === store.id && t.aktif)
    .sort((a, b) => a.nomor - b.nomor);
}

export function getAvailableTables(storeId, waktuMulaiIso = null) {
  if (isLive()) {
    const store = getLiveStores().find((s) => s.id === storeId);
    if (!store || !storeUsesTables(store)) return [];
    return getLiveTables(storeId);
  }
  const { db } = getState();
  const store = db.stores.find((s) => s.id === storeId);
  if (!storeUsesTables(store)) return [];
  const tables = getStoreTablesForStore(store);
  const startMs = waktuMulaiIso ? new Date(waktuMulaiIso).getTime() : Date.now();
  const durationMin = store.durasi_meja_menit || 90;
  const endMs = startMs + durationMin * 60000;

  return tables.map((t) => {
    const conflict = db.tableBookings.some((tb) => {
      if (tb.table_id !== t.id || tb.status !== 'active') return false;
      const bStart = new Date(tb.waktu_mulai).getTime();
      const bEnd = new Date(tb.waktu_selesai).getTime();
      return startMs < bEnd && endMs > bStart;
    });
    return {
      table_id: t.id,
      nomor: t.nomor,
      kapasitas: t.kapasitas,
      sumber_meja: 'toko',
      tersedia: !conflict,
    };
  });
}

// ============================================================================
// CART MANAGEMENT
// ============================================================================

export function addToCart(store, product, qtyDelta = 1) {
  const state = getState();
  if (store.mode_toko !== 'public' || store.status_verifikasi !== 'approved') {
    throw new Error('Toko ini belum tersedia untuk pesanan online.');
  }
  if (!isStoreOpenNow(store.jam_buka)) {
    throw new Error('Toko sedang tutup. Pemesanan dibuka sesuai jam operasional.');
  }
  if (!product.aktif || product.stok <= 0) {
    throw new Error('Menu sedang habis atau tidak aktif.');
  }

  if (state.cart.storeId && state.cart.storeId !== store.id && state.cart.items.length > 0) {
    return { conflict: true, currentStoreName: state.cart.storeName };
  }

  if (!state.cart.storeId || state.cart.storeId !== store.id) {
    state.cart = {
      storeId: store.id,
      storeName: store.nama,
      storeSlug: store.slug,
      items: [],
    };
  }

  const existing = state.cart.items.find((i) => i.productId === product.id);
  if (existing) {
    const nextQty = existing.qty + qtyDelta;
    if (nextQty <= 0) {
      state.cart.items = state.cart.items.filter((i) => i.productId !== product.id);
    } else if (nextQty > product.stok) {
      throw new Error(`Stok ${product.nama} tersisa ${product.stok}.`);
    } else {
      existing.qty = nextQty;
      existing.harga = product.harga;
      existing.nama = product.nama;
    }
  } else if (qtyDelta > 0) {
    if (qtyDelta > product.stok) {
      throw new Error(`Stok ${product.nama} tersisa ${product.stok}.`);
    }
    state.cart.items.push({
      productId: product.id,
      nama: product.nama,
      harga: product.harga,
      foto_url: product.foto_url || '',
      qty: qtyDelta,
    });
  }

  if (state.cart.items.length === 0) {
    state.cart = { storeId: null, storeName: '', storeSlug: '', items: [] };
  }
  persistCart();
  return { conflict: false };
}

export function replaceCartWithStoreItem(store, product, qty = 1) {
  const state = getState();
  const safeQty = Math.max(1, Math.min(product.stok || 1, Number(qty) || 1));
  state.cart = {
    storeId: store.id,
    storeName: store.nama,
    storeSlug: store.slug,
    items: [
      {
        productId: product.id,
        nama: product.nama,
        harga: product.harga,
        foto_url: product.foto_url || '',
        qty: safeQty,
      },
    ],
  };
  persistCart();
}

export function updateCartQty(productId, delta) {
  const state = getState();
  const item = state.cart.items.find((i) => i.productId === productId);
  if (!item) return;
  const prod = state.db.products.find((p) => p.id === productId);
  const maxStok = prod ? prod.stok : 99;
  const next = item.qty + delta;
  if (next <= 0) {
    state.cart.items = state.cart.items.filter((i) => i.productId !== productId);
  } else if (next > maxStok) {
    throw new Error(`Stok tersisa ${maxStok}.`);
  } else {
    item.qty = next;
  }
  if (state.cart.items.length === 0) {
    state.cart = { storeId: null, storeName: '', storeSlug: '', items: [] };
  }
  persistCart();
}

export function clearCart() {
  const state = getState();
  state.cart = { storeId: null, storeName: '', storeSlug: '', items: [] };
  persistCart();
}

// ============================================================================
// CHECKOUT, ORDERS, PAYMENTS & REVIEWS
// ============================================================================

function getNextDailyQueueNumber(storeId) {
  const state = getState();
  const today = todayDateStr();
  const existingToday = state.db.orders.filter(
    (o) =>
      o.store_id === storeId &&
      o.sumber === 'online' &&
      o.created_at.slice(0, 10) === today &&
      o.nomor_antrean != null
  );
  const maxQ = existingToday.reduce((m, o) => Math.max(m, o.nomor_antrean || 0), 14);
  return maxQ + 1;
}

export async function createOrder({
  storeId,
  items,
  modeLayanan,
  paymentChannel,
  waktuAmbil = null,
  tableId = null,
  bookingId = null,
  catatan = '',
}) {
  if (!items || items.length === 0) {
    throw new Error('Keranjang masih kosong.');
  }
  if (isLive()) {
    const order = await liveCreateOrder({
      storeId,
      items: items.map((row) => ({ product_id: row.productId, qty: row.qty })),
      modeLayanan,
      paymentChannel,
      waktuAmbil,
      tableId,
      bookingId,
      catatan: catatan?.trim() || null,
    });
    clearCart();
    return order;
  }
  const state = getState();
  const profile = getCurrentProfile();
  if (!profile) {
    throw new Error('Silakan masuk atau daftar sebelum membuat pesanan.');
  }

  const store = state.db.stores.find((s) => s.id === storeId);
  if (!store || store.mode_toko !== 'public' || store.status_verifikasi !== 'approved') {
    throw new Error('Toko tidak tersedia untuk pemesanan.');
  }
  if (!isStoreOpenNow(store.jam_buka)) {
    throw new Error('Toko sedang tutup saat ini.');
  }
  if (!store.metode_aktif?.[modeLayanan]) {
    throw new Error('Mode layanan ini tidak diaktifkan oleh toko.');
  }
  if (!store.metode_bayar_aktif?.[paymentChannel]) {
    throw new Error('Metode pembayaran tidak aktif di toko ini.');
  }
  if (catatan && catatan.length > 200) {
    throw new Error('Catatan maksimal 200 karakter.');
  }

  const orderItems = [];
  let total = 0;
  for (const row of items) {
    const prod = state.db.products.find((p) => p.id === row.productId && p.store_id === storeId);
    if (!prod || !prod.aktif) {
      throw new Error(`Menu ${row.nama || ''} tidak lagi tersedia.`);
    }
    if (prod.stok < row.qty) {
      throw new Error(`Stok ${prod.nama} tidak mencukupi (tersisa ${prod.stok}).`);
    }
    orderItems.push({
      product_id: prod.id,
      nama_snapshot: prod.nama,
      harga_snapshot: prod.harga,
      hpp_snapshot: prod.hpp ?? 0,
      qty: row.qty,
    });
    total += prod.harga * row.qty;
  }

  let finalBookingId = null;
  let tableNomor = null;
  const usesTables = storeUsesTables(store);

  if (modeLayanan === 'dine_in' && usesTables) {
    if (!tableId) throw new Error('Silakan pilih nomor meja terlebih dahulu.');
    const avail = getAvailableTables(store.id, waktuAmbil || new Date().toISOString());
    const chosen = avail.find((t) => t.table_id === tableId);
    if (!chosen || !chosen.tersedia) {
      throw new Error('Maaf, meja tersebut baru saja terisi pada jam tersebut. Pilih meja lain.');
    }
    const startMs = waktuAmbil ? new Date(waktuAmbil).getTime() : Date.now();
    const durationMin = store.durasi_meja_menit || 90;
    const newBooking = {
      id: makeId('book'),
      table_id: tableId,
      customer_id: profile.id,
      waktu_mulai: new Date(startMs).toISOString(),
      waktu_selesai: new Date(startMs + durationMin * 60000).toISOString(),
      status: 'active',
    };
    state.db.tableBookings.push(newBooking);
    finalBookingId = newBooking.id;
    tableNomor = chosen.nomor;
  }

  if ((modeLayanan === 'take_away' || modeLayanan === 'pre_order') && !waktuAmbil) {
    throw new Error('Pilih jam ambil pesanan terlebih dahulu.');
  }

  for (const oi of orderItems) {
    const prod = state.db.products.find((p) => p.id === oi.product_id);
    prod.stok -= oi.qty;
  }

  const seq = state.db.nextOrderSeq++;
  const kode = `LK-${String(seq).padStart(4, '0')}`;
  const antrean = getNextDailyQueueNumber(store.id);
  const newOrder = {
    id: makeId('ord'),
    kode,
    store_id: store.id,
    customer_id: profile.id,
    booking_id: finalBookingId,
    table_nomor: tableNomor,
    sumber: 'online',
    mode_layanan: modeLayanan,
    waktu_ambil: waktuAmbil || null,
    nomor_antrean: antrean,
    nama_pelanggan: profile.nama,
    no_wa_pelanggan: profile.no_wa,
    catatan: catatan.trim(),
    status_pesanan: 'placed',
    status_bayar: 'unpaid',
    alasan_tolak: null,
    total,
    created_at: new Date().toISOString(),
    items: orderItems,
    payment: {
      metode: paymentChannel,
      nominal: total,
      status: 'unpaid',
      bukti_url: null,
      bukti_diunggah_at: null,
      alasan_bukti_ditolak: null,
      uang_diterima: null,
      kembalian: null,
    },
    quick_messages: [],
  };

  state.db.orders.unshift(newOrder);
  state.db.notifications.unshift({
    id: makeId('ntf'),
    user_id: store.owner_id,
    order_id: newOrder.id,
    judul: `Pesanan Baru #${kode}`,
    isi: `${profile.nama} memesan ${orderItems.length} menu (${paymentChannel.toUpperCase()})`,
    sudah_dibaca: false,
    created_at: new Date().toISOString(),
  });

  clearCart();
  persistDb();
  return newOrder;
}

export function fetchMyOrders() {
  if (isLive()) return getLiveMyOrders();
  const { db } = getState();
  const profile = getCurrentProfile();
  if (!profile) return [];
  return db.orders
    .filter((o) => o.customer_id === profile.id)
    .map((o) => {
      const store = db.stores.find((s) => s.id === o.store_id) || {};
      const review = db.reviews.find((r) => r.order_id === o.id) || null;
      const paymentInfo = db.storePaymentInfo[o.store_id] || null;
      return {
        ...o,
        store,
        review,
        paymentInfo,
      };
    })
    .sort((a, b) => new Date(b.created_at) - new Date(a.created_at));
}

export async function uploadPaymentProof(orderId, dataUrl) {
  if (!dataUrl) throw new Error('Pilih foto bukti bayar terlebih dahulu.');
  if (isLive()) {
    const file = typeof dataUrl === 'string' ? dataUrlToFile(dataUrl) : dataUrl;
    return liveUploadPaymentProof(orderId, file);
  }
  const state = getState();
  const order = state.db.orders.find((o) => o.id === orderId);
  if (!order) throw new Error('Pesanan tidak ditemukan.');
  if (order.payment?.metode === 'tunai') {
    throw new Error('Pembayaran tunai dikonfirmasi langsung oleh kasir.');
  }

  order.status_bayar = 'waiting_confirmation';
  order.payment.status = 'waiting_confirmation';
  order.payment.bukti_url = dataUrl;
  order.payment.bukti_diunggah_at = new Date().toISOString();
  order.payment.alasan_bukti_ditolak = null;

  const store = state.db.stores.find((s) => s.id === order.store_id);
  if (store) {
    state.db.notifications.unshift({
      id: makeId('ntf'),
      user_id: store.owner_id,
      order_id: order.id,
      judul: `Bukti Bayar Diunggah (#${order.kode})`,
      isi: `Pelanggan mengunggah bukti ${order.payment.metode.toUpperCase()} senilai Rp${order.total.toLocaleString('id-ID')}.`,
      sudah_dibaca: false,
      created_at: new Date().toISOString(),
    });
  }

  persistDb();
  return order;
}

export async function submitReview({ orderId, storeId, rating, komentar = '' }) {
  if (isLive()) return liveSubmitReview({ orderId, storeId, rating, komentar });
  const state = getState();
  const profile = getCurrentProfile();
  if (!profile) throw new Error('Silakan masuk terlebih dahulu.');
  const order = state.db.orders.find((o) => o.id === orderId && o.customer_id === profile.id);
  if (!order) throw new Error('Pesanan tidak ditemukan.');
  if (order.status_pesanan !== 'completed') {
    throw new Error('Ulasan hanya dapat dikirim setelah pesanan Selesai.');
  }
  if (state.db.reviews.some((r) => r.order_id === orderId)) {
    throw new Error('Pesanan ini sudah pernah diulas.');
  }
  const numRating = Number(rating);
  if (numRating < 1 || numRating > 5) {
    throw new Error('Pilih rating bintang 1 hingga 5.');
  }

  const rev = {
    id: makeId('rev'),
    order_id: orderId,
    store_id: storeId,
    customer_id: profile.id,
    nama_pelanggan: profile.nama,
    rating: numRating,
    komentar: (komentar || '').trim() || null,
    disembunyikan: false,
    created_at: new Date().toISOString(),
  };
  state.db.reviews.unshift(rev);

  const store = state.db.stores.find((s) => s.id === storeId);
  if (store) {
    const visible = state.db.reviews.filter((r) => r.store_id === storeId && !r.disembunyikan);
    const totalStars = visible.reduce((sum, r) => sum + r.rating, 0);
    const baseCount = Math.max(0, (store.rating_count || 0) - Math.max(0, visible.length - 1));
    const baseSum = baseCount * (store.rating_avg || 0);
    const newCount = baseCount + visible.length;
    store.rating_count = newCount;
    store.rating_avg = Number(((baseSum + totalStars) / Math.max(1, newCount)).toFixed(2));
  }

  persistDb();
  return rev;
}

// ============================================================================
// MERCHANT OPERATIONS
// ============================================================================

export function fetchOwnerProducts(storeId) {
  if (isLive()) return getLiveOwnerProducts(storeId);
  const { db } = getState();
  return db.products
    .filter((p) => p.store_id === storeId)
    .sort((a, b) => Number(b.aktif) - Number(a.aktif) || a.nama.localeCompare(b.nama));
}

function emptySimulationTracking() {
  return {
    settings: { alerts_enabled: false, deviation_threshold_pct: 20 },
    scenarios: [],
    priceHistory: [],
    alerts: [],
  };
}

export function getSimulationTracking(storeId) {
  if (isLive()) return getLiveSimulationTracking(storeId);
  const { db } = getState();
  if (!db.simulationTracking) db.simulationTracking = {};
  if (!db.simulationTracking[storeId]) db.simulationTracking[storeId] = emptySimulationTracking();
  const tracking = db.simulationTracking[storeId];
  const store = db.stores.find((item) => item.id === storeId);
  const scenario = tracking.scenarios.find((item) => item.aktif);
  if (!store || !scenario || !tracking.settings.alerts_enabled) return tracking;

  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const periodStart = new Date(today);
  periodStart.setDate(periodStart.getDate() - 7);
  if (new Date(scenario.created_at).getTime() > periodStart.getTime()) return tracking;
  const localDateKey = (date) => `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
  const alertDate = localDateKey(today);
  if (tracking.alerts.some((alert) => alert.alert_date === alertDate && alert.scenario_id === scenario.id)) {
    return tracking;
  }

  let grossTotal = 0;
  for (const order of db.orders) {
    const createdAt = new Date(order.created_at);
    if (
      order.store_id !== storeId ||
      order.status_pesanan !== 'completed' ||
      order.status_bayar !== 'paid' ||
      createdAt < periodStart ||
      createdAt >= today
    ) continue;
    for (const item of order.items || []) {
      grossTotal += (Number(item.harga_snapshot) - Number(item.hpp_snapshot || 0)) * Number(item.qty || 0);
    }
  }

  const expected = Number(scenario.baseline.expected_daily_gross_profit);
  const actual = grossTotal / 7;
  const threshold = Number(tracking.settings.deviation_threshold_pct) || 20;
  if (!Number.isFinite(expected) || expected <= 0 || actual >= expected * (1 - threshold / 100)) return tracking;

  const deviation = Math.round(((expected - actual) / expected) * 1000) / 10;
  const alert = {
    id: makeId('simulation-alert'),
    store_id: storeId,
    scenario_id: scenario.id,
    scenario_name: scenario.nama,
    alert_date: alertDate,
    period_start: localDateKey(periodStart),
    period_end: localDateKey(new Date(today.getTime() - 86400000)),
    expected_daily_gross: expected,
    actual_daily_gross: actual,
    deviation_pct: deviation,
    created_at: new Date().toISOString(),
  };
  tracking.alerts.unshift(alert);
  db.notifications.unshift({
    id: makeId('ntf'),
    user_id: store.owner_id,
    order_id: null,
    judul: 'Hasil usaha di bawah skenario',
    isi: `Rata-rata laba kotor harian 7 hari terakhir Rp${Math.round(actual).toLocaleString('id-ID')}, sekitar ${deviation}% di bawah target skenario Rp${Math.round(expected).toLocaleString('id-ID')}.`,
    sudah_dibaca: false,
    created_at: alert.created_at,
  });
  persistDb();
  return tracking;
}

export async function prepareSimulationTracking(storeId) {
  if (isLive()) return liveLoadSimulationTracking(storeId);
  return getSimulationTracking(storeId);
}

export async function saveSimulationScenario(storeId, { name, scope, baseline }) {
  const cleanName = String(name || '').trim();
  if (!cleanName) throw new Error('Nama skenario acuan wajib diisi.');
  if (!['single', 'store'].includes(scope)) throw new Error('Cakupan skenario tidak valid.');
  if (!baseline || !Number.isFinite(Number(baseline.expected_daily_gross_profit)) ||
      Number(baseline.expected_daily_gross_profit) <= 0) {
    throw new Error('Laba kotor harian skenario harus lebih dari nol.');
  }
  if (isLive()) return liveSaveSimulationScenario(storeId, { name: cleanName, scope, baseline });

  const state = getState();
  const store = state.db.stores.find((item) => item.id === storeId);
  if (!store || store.owner_id !== state.session.userId) throw new Error('Toko pemilik tidak ditemukan.');
  const tracking = getSimulationTracking(storeId);
  tracking.scenarios.forEach((scenario) => { scenario.aktif = false; });
  const scenario = {
    id: makeId('scenario'),
    store_id: storeId,
    created_by: state.session.userId,
    nama: cleanName.slice(0, 100),
    cakupan: scope,
    baseline,
    aktif: true,
    created_at: new Date().toISOString(),
  };
  tracking.scenarios.unshift(scenario);
  persistDb();
  return scenario;
}

export async function setSimulationAlertSettings(storeId, { enabled, thresholdPct }) {
  const threshold = Number(thresholdPct);
  if (!Number.isFinite(threshold) || threshold < 5 || threshold > 90) {
    throw new Error('Ambang peringatan harus antara 5% dan 90%.');
  }
  if (isLive()) {
    return liveSetSimulationAlertSettings(storeId, { enabled: Boolean(enabled), thresholdPct: threshold });
  }

  const state = getState();
  const store = state.db.stores.find((item) => item.id === storeId);
  if (!store || store.owner_id !== state.session.userId) throw new Error('Toko pemilik tidak ditemukan.');
  const tracking = getSimulationTracking(storeId);
  if (enabled && !tracking.scenarios.some((scenario) => scenario.aktif)) {
    throw new Error('Simpan skenario acuan sebelum mengaktifkan peringatan.');
  }
  tracking.settings = {
    alerts_enabled: Boolean(enabled),
    deviation_threshold_pct: threshold,
    updated_at: new Date().toISOString(),
  };
  persistDb();
  return tracking.settings;
}

export async function applySimulationPriceChanges(storeId, changes, scenarioId = null) {
  if (!Array.isArray(changes) || changes.length < 1 || changes.length > 50) {
    throw new Error('Pilih antara 1 dan 50 menu untuk diterapkan.');
  }
  if (isLive()) return liveApplySimulationPriceChanges(storeId, changes, scenarioId);

  const state = getState();
  const store = state.db.stores.find((item) => item.id === storeId);
  if (!store || store.owner_id !== state.session.userId) throw new Error('Toko pemilik tidak ditemukan.');
  const ids = new Set();
  const validated = changes.map((change) => {
    const product = state.db.products.find((item) => item.id === change.productId && item.store_id === storeId && item.aktif);
    const price = Number(change.newPrice);
    const hpp = Number(change.newHpp);
    if (!product || ids.has(change.productId)) throw new Error('Produk simulasi tidak valid atau terduplikasi.');
    if (!Number.isFinite(price) || price <= 0 || !Number.isFinite(hpp) || hpp < 0) {
      throw new Error('Harga jual atau HPP simulasi tidak valid.');
    }
    ids.add(change.productId);
    return { product, price, hpp };
  });

  const tracking = getSimulationTracking(storeId);
  const activeScenario = tracking.scenarios.find((scenario) => scenario.id === scenarioId);
  const history = [];
  for (const { product, price, hpp } of validated) {
    const oldPrice = Number(product.harga) || 0;
    const oldHpp = Number(product.hpp) || 0;
    product.harga = price;
    product.hpp = hpp;
    if (oldPrice !== price || oldHpp !== hpp) {
      const expectedProduct = activeScenario?.baseline?.products?.find((item) => item.product_id === product.id);
      const volume = expectedProduct ? Number(expectedProduct.volume_per_day) : null;
      const hasVolume = Number.isFinite(volume) && volume >= 0;
      const row = {
        id: makeId('price-history'),
        store_id: storeId,
        product_id: product.id,
        product_name: product.nama,
        scenario_id: scenarioId,
        scenario_name: tracking.scenarios.find((scenario) => scenario.id === scenarioId)?.nama || null,
        changed_by: state.session.userId,
        old_price: oldPrice,
        new_price: price,
        old_hpp: oldHpp,
        new_hpp: hpp,
        estimated_daily_gross_before: hasVolume ? (oldPrice - oldHpp) * volume : null,
        estimated_daily_gross_after: hasVolume ? (price - hpp) * volume : null,
        estimated_daily_gross_delta: hasVolume ? ((price - hpp) - (oldPrice - oldHpp)) * volume : null,
        created_at: new Date().toISOString(),
      };
      tracking.priceHistory.unshift(row);
      history.push(row);
    }
  }
  persistDb();
  return history;
}

export function saveProductWithCost(storeId, product) {
  const state = getState();
  const nama = (product.nama || '').trim();
  const kategori = (product.kategori || '').trim() || 'Menu Utama';
  const harga = Number(product.harga);
  const hpp = Number(product.hpp);
  const stok = Number(product.stok);
  const ambang = Number(product.ambang_stok ?? 5);

  if (!nama) throw new Error('Nama menu wajib diisi.');
  if (!Number.isFinite(harga) || harga <= 0) throw new Error('Harga jual harus lebih dari 0.');
  if (!Number.isFinite(hpp) || hpp < 0) throw new Error('HPP (modal per porsi) wajib diisi.');
  if (!Number.isFinite(stok) || stok < 0) throw new Error('Stok tidak boleh negatif.');

  if (isLive()) {
    return liveSaveProduct(storeId, {
      ...product,
      nama,
      kategori,
      harga,
      hpp,
      stok,
      ambang_stok: Math.max(0, ambang),
      aktif: product.aktif ?? true,
    });
  }

  if (product.id) {
    const target = state.db.products.find((p) => p.id === product.id && p.store_id === storeId);
    if (!target) throw new Error('Produk tidak ditemukan.');
    Object.assign(target, {
      nama,
      kategori,
      harga,
      hpp,
      stok,
      ambang_stok: Math.max(0, ambang),
      foto_url: product.foto_url !== undefined ? product.foto_url : target.foto_url,
      aktif: product.aktif ?? true,
    });
    persistDb();
    return target;
  }

  const created = {
    id: makeId('prod'),
    store_id: storeId,
    nama,
    kategori,
    harga,
    hpp,
    stok,
    ambang_stok: Math.max(0, ambang),
    foto_url: product.foto_url || '',
    aktif: product.aktif ?? true,
  };
  state.db.products.unshift(created);
  persistDb();
  return created;
}

export function fetchStoreOrders(storeId) {
  if (isLive()) return getLiveStoreOrders(storeId);
  const { db } = getState();
  return db.orders
    .filter((o) => o.store_id === storeId)
    .sort((a, b) => {
      const tA = a.waktu_ambil ? new Date(a.waktu_ambil).getTime() : new Date(a.created_at).getTime();
      const tB = b.waktu_ambil ? new Date(b.waktu_ambil).getTime() : new Date(b.created_at).getTime();
      return tA - tB;
    });
}

export async function confirmPayment(orderId) {
  if (isLive()) return liveConfirmPayment(orderId);
  const state = getState();
  const order = state.db.orders.find((o) => o.id === orderId);
  if (!order) throw new Error('Pesanan tidak ditemukan.');
  order.status_bayar = 'paid';
  order.payment.status = 'paid';
  order.payment.paid_at = new Date().toISOString();
  order.payment.alasan_bukti_ditolak = null;

  if (order.customer_id) {
    state.db.notifications.unshift({
      id: makeId('ntf'),
      user_id: order.customer_id,
      order_id: order.id,
      judul: `Pembayaran Lunas (#${order.kode})`,
      isi: 'Toko telah mengonfirmasi pembayaranmu. Pesanan segera diproses.',
      sudah_dibaca: false,
      created_at: new Date().toISOString(),
    });
  }
  persistDb();
  return order;
}

export async function rejectPaymentProof(orderId, alasan) {
  const clean = (alasan || '').trim();
  if (!clean) throw new Error('Alasan penolakan bukti bayar wajib diisi.');
  if (clean.length > 200) throw new Error('Alasan maksimal 200 karakter.');
  if (isLive()) return liveRejectPaymentProof(orderId, clean);
  const state = getState();
  const order = state.db.orders.find((o) => o.id === orderId);
  if (!order) throw new Error('Pesanan tidak ditemukan.');

  order.status_bayar = 'failed';
  order.payment.status = 'failed';
  order.payment.alasan_bukti_ditolak = clean;

  if (order.customer_id) {
    state.db.notifications.unshift({
      id: makeId('ntf'),
      user_id: order.customer_id,
      order_id: order.id,
      judul: `Bukti Bayar Ditolak (#${order.kode})`,
      isi: `Alasan: ${clean}. Silakan unggah ulang bukti yang sesuai.`,
      sudah_dibaca: false,
      created_at: new Date().toISOString(),
    });
  }
  persistDb();
  return order;
}

export async function updateOrderStatus(orderId, nextStatus, alasanTolak = null) {
  if (isLive()) {
    const clean = (alasanTolak || '').trim();
    if (nextStatus === 'rejected' && !clean) throw new Error('Alasan penolakan pesanan wajib diisi.');
    return liveUpdateOrderStatus(orderId, nextStatus, clean || null);
  }
  const state = getState();
  const order = state.db.orders.find((o) => o.id === orderId);
  if (!order) throw new Error('Pesanan tidak ditemukan.');

  const allowedTransitions = {
    placed: ['confirmed', 'rejected', 'cancelled'],
    confirmed: ['preparing', 'cancelled'],
    preparing: ['ready'],
    ready: ['completed'],
  };

  if (!allowedTransitions[order.status_pesanan]?.includes(nextStatus)) {
    throw new Error(`Transisi status dari "${order.status_pesanan}" ke "${nextStatus}" tidak diizinkan.`);
  }

  if (
    nextStatus === 'preparing' &&
    ['qris', 'transfer'].includes(order.payment?.metode) &&
    order.status_bayar !== 'paid'
  ) {
    throw new Error('Pesanan QRIS / Transfer hanya bisa Diproses setelah pembayaran dikonfirmasi Lunas.');
  }

  if (nextStatus === 'completed' && order.status_bayar !== 'paid') {
    throw new Error('Pesanan belum lunas. Konfirmasi pembayaran dulu sebelum menyelesaikan.');
  }

  if (nextStatus === 'rejected') {
    const clean = (alasanTolak || '').trim();
    if (!clean) throw new Error('Alasan penolakan pesanan wajib diisi.');
    order.alasan_tolak = clean;
  }

  if (nextStatus === 'rejected' || nextStatus === 'cancelled') {
    for (const item of order.items) {
      const prod = state.db.products.find((p) => p.id === item.product_id);
      if (prod) prod.stok += item.qty;
    }
    if (order.booking_id) {
      const stillUsed = state.db.orders.some(
        (o) =>
          o.id !== order.id &&
          o.booking_id === order.booking_id &&
          !['rejected', 'cancelled', 'completed'].includes(o.status_pesanan)
      );
      if (!stillUsed) {
        const bk = state.db.tableBookings.find((b) => b.id === order.booking_id);
        if (bk) bk.status = 'cancelled';
      }
    }
  }

  order.status_pesanan = nextStatus;

  if (order.customer_id) {
    const statusText = {
      confirmed: 'diterima toko',
      preparing: 'sedang diproses',
      ready: 'siap diambil / diantar ke meja',
      completed: 'selesai. Terima kasih!',
      rejected: `ditolak (${order.alasan_tolak})`,
      cancelled: 'dibatalkan',
    }[nextStatus];
    state.db.notifications.unshift({
      id: makeId('ntf'),
      user_id: order.customer_id,
      order_id: order.id,
      judul: `Pesanan #${order.kode} ${statusText}`,
      isi: `Status pesanan #${order.kode} diperbarui menjadi ${statusText}.`,
      sudah_dibaca: false,
      created_at: new Date().toISOString(),
    });
  }

  persistDb();
  return order;
}

export async function sendQuickMessage(storeId, pesan, orderId = null) {
  const clean = (pesan || '').trim();
  if (!clean) throw new Error('Pesan tidak boleh kosong.');
  if (clean.length > 100) throw new Error('Pesan cepat maksimal 100 karakter.');
  if (isLive()) return liveSendQuickMessage(storeId, clean, orderId);
  const state = getState();
  const store = state.db.stores.find((s) => s.id === storeId);
  if (!store) throw new Error('Toko tidak ditemukan.');

  const activeTargets = state.db.orders.filter(
    (o) =>
      o.store_id === storeId &&
      !['completed', 'rejected', 'cancelled'].includes(o.status_pesanan) &&
      (!orderId || o.id === orderId)
  );

  let sentCount = 0;
  for (const ord of activeTargets) {
    ord.quick_messages = ord.quick_messages || [];
    ord.quick_messages.push({ isi: clean, created_at: new Date().toISOString() });
    if (ord.customer_id) {
      state.db.notifications.unshift({
        id: makeId('ntf'),
        user_id: ord.customer_id,
        order_id: ord.id,
        judul: `Pesan dari ${store.nama} (#${ord.kode})`,
        isi: clean,
        sudah_dibaca: false,
        created_at: new Date().toISOString(),
      });
      sentCount++;
    }
  }

  persistDb();
  return sentCount || activeTargets.length;
}

export function createPosOrder({
  storeId,
  items,
  modeLayanan = 'dine_in',
  metodeBayar = 'tunai',
  uangDiterima = null,
  tableNomor = null,
  namaPelanggan = 'Pelanggan Kasir',
}) {
  if (isLive()) {
    return liveCreatePosOrder({
      storeId,
      items,
      modeLayanan,
      metodeBayar,
      uangDiterima,
      tableNomor,
      namaPelanggan,
    });
  }
  const state = getState();
  const store = state.db.stores.find((s) => s.id === storeId);
  if (!store) throw new Error('Toko tidak ditemukan.');
  if (!items || items.length === 0) throw new Error('Keranjang kasir masih kosong.');
  if (!store.metode_bayar_aktif?.[metodeBayar]) {
    throw new Error('Metode bayar ini belum diaktifkan di Pengaturan toko.');
  }

  let total = 0;
  const orderItems = [];
  for (const item of items) {
    const prod = state.db.products.find((p) => p.id === item.productId && p.store_id === storeId);
    if (!prod || !prod.aktif) throw new Error(`Menu ${item.nama} tidak tersedia.`);
    if (prod.stok < item.qty) throw new Error(`Stok ${prod.nama} kurang (sisa ${prod.stok}).`);
    orderItems.push({
      product_id: prod.id,
      nama_snapshot: prod.nama,
      harga_snapshot: prod.harga,
      hpp_snapshot: prod.hpp ?? 0,
      qty: item.qty,
    });
    total += prod.harga * item.qty;
  }

  let received = null;
  let change = null;
  if (metodeBayar === 'tunai') {
    received = uangDiterima != null && uangDiterima !== '' ? Number(uangDiterima) : total;
    if (received < total) {
      throw new Error('Uang diterima kurang dari total transaksi.');
    }
    change = received - total;
  }

  for (const oi of orderItems) {
    const prod = state.db.products.find((p) => p.id === oi.product_id);
    prod.stok -= oi.qty;
  }

  const seq = state.db.nextOrderSeq++;
  const kode = `LK-${String(seq).padStart(4, '0')}`;
  const order = {
    id: makeId('pos'),
    kode,
    store_id: storeId,
    customer_id: null,
    booking_id: null,
    table_nomor: tableNomor || null,
    sumber: 'pos',
    mode_layanan: modeLayanan,
    waktu_ambil: null,
    nomor_antrean: null,
    nama_pelanggan: (namaPelanggan || 'Pelanggan Kasir').trim(),
    no_wa_pelanggan: null,
    catatan: null,
    status_pesanan: 'completed',
    status_bayar: 'paid',
    alasan_tolak: null,
    total,
    created_at: new Date().toISOString(),
    items: orderItems,
    payment: {
      metode: metodeBayar,
      nominal: total,
      uang_diterima: received,
      kembalian: change,
      status: 'paid',
      paid_at: new Date().toISOString(),
    },
    quick_messages: [],
  };

  state.db.orders.unshift(order);
  persistDb();
  return order;
}

// ============================================================================
// REPORTS & BUSINESS SIMULATION
// ============================================================================

export function getStoreReport(storeId, { period = '7d', source = 'all', customStart = null, customEnd = null } = {}) {
  if (isLive()) {
    return getLiveReport(storeId, { period, source, customStart, customEnd });
  }
  const { db } = getState();
  const now = new Date();
  let start = new Date();
  let end = new Date();

  if (period === 'today') {
    start.setHours(0, 0, 0, 0);
  } else if (period === '30d') {
    start.setDate(now.getDate() - 29);
    start.setHours(0, 0, 0, 0);
  } else if (period === 'custom' && customStart && customEnd) {
    start = new Date(`${customStart}T00:00:00`);
    end = new Date(`${customEnd}T23:59:59`);
  } else {
    start.setDate(now.getDate() - 6);
    start.setHours(0, 0, 0, 0);
  }

  const qualifying = db.orders.filter((o) => {
    if (o.store_id !== storeId) return false;
    if (o.status_pesanan !== 'completed' || o.status_bayar !== 'paid') return false;
    if (source !== 'all' && o.sumber !== source) return false;
    const t = new Date(o.created_at);
    return t >= start && t <= end;
  });

  let omzet = 0;
  let hpp = 0;
  const productAgg = new Map();
  const hourlyBuckets = Array.from({ length: 13 }, (_, idx) => ({ hour: idx + 9, count: 0 }));
  const dailyMap = new Map();

  const daysSpan = period === 'today' ? 1 : period === '30d' ? 30 : 7;
  for (let i = Math.min(daysSpan - 1, 13); i >= 0; i--) {
    const d = new Date(end);
    d.setDate(end.getDate() - i);
    const key = d.toISOString().slice(0, 10);
    dailyMap.set(key, {
      date: key,
      label: new Intl.DateTimeFormat('id-ID', { weekday: 'short', timeZone: 'Asia/Jakarta' }).format(d),
      online: 0,
      pos: 0,
    });
  }

  for (const ord of qualifying) {
    omzet += ord.total;
    const dKey = ord.created_at.slice(0, 10);
    if (!dailyMap.has(dKey)) {
      const d = new Date(ord.created_at);
      dailyMap.set(dKey, {
        date: dKey,
        label: new Intl.DateTimeFormat('id-ID', { day: '2-digit', month: 'short' }).format(d),
        online: 0,
        pos: 0,
      });
    }
    const dayEntry = dailyMap.get(dKey);
    if (ord.sumber === 'online') dayEntry.online += ord.total;
    else dayEntry.pos += ord.total;

    const hr = new Date(ord.created_at).getHours();
    const hb = hourlyBuckets.find((b) => b.hour === hr) || hourlyBuckets[hourlyBuckets.length - 1];
    if (hb) hb.count++;

    for (const item of ord.items) {
      const itemRev = item.harga_snapshot * item.qty;
      const itemCost = (item.hpp_snapshot || 0) * item.qty;
      hpp += itemCost;
      const cur = productAgg.get(item.nama_snapshot) || { nama: item.nama_snapshot, qty: 0, omzet: 0, hpp: 0 };
      cur.qty += item.qty;
      cur.omzet += itemRev;
      cur.hpp += itemCost;
      productAgg.set(item.nama_snapshot, cur);
    }
  }

  const storeExpenses = db.expenses.filter((e) => e.store_id === storeId);
  const currentMonth = todayDateStr().slice(0, 7);
  const totalMonthlyExpenses = storeExpenses
    .filter((e) => String(e.tanggal || '').slice(0, 7) === currentMonth)
    .reduce((s, e) => s + Number(e.nominal || 0), 0);
  const daysInView = Math.max(1, Math.ceil((end - start) / (1000 * 3600 * 24)));
  const biayaOps = Math.round((totalMonthlyExpenses / 30) * Math.min(30, daysInView));
  const labaKotor = omzet - hpp;
  const estLabaBersih = labaKotor - biayaOps;

  const topProducts = Array.from(productAgg.values())
    .map((p) => ({
      ...p,
      marginPct: p.omzet > 0 ? Math.round(((p.omzet - p.hpp) / p.omzet) * 100) : 0,
    }))
    .sort((a, b) => b.qty - a.qty)
    .slice(0, 6);
  const dailySeriesAll = Array.from(dailyMap.values());

  return {
    omzet,
    hpp,
    labaKotor,
    biayaOps,
    totalMonthlyExpenses,
    estLabaBersih,
    transaksi: qualifying.length,
    dailySeries: dailySeriesAll.slice(-7),
    dailySeriesAll,
    hourlyBuckets,
    topProducts,
    expenses: storeExpenses,
  };
}

export function createExpense(storeId, { nama, nominal, tanggal }) {
  const clean = (nama || '').trim();
  const num = Number(nominal);
  if (!clean) throw new Error('Nama biaya wajib diisi.');
  if (!Number.isFinite(num) || num <= 0) throw new Error('Nominal biaya harus lebih dari 0.');
  if (isLive()) return liveCreateExpense(storeId, { nama: clean, nominal: num, tanggal });
  const state = getState();
  const exp = {
    id: makeId('exp'),
    store_id: storeId,
    nama: clean,
    nominal: num,
    tanggal: tanggal || todayDateStr(),
  };
  state.db.expenses.unshift(exp);
  persistDb();
  return exp;
}

export async function prepareProductAvgVolume(storeId, productId) {
  if (isLive()) {
    return liveFetchProductAvgVolume(storeId, productId);
  }
  return getProduct30DayAvgVolume(storeId, productId).value;
}

export function getProduct30DayAvgVolume(storeId, productId) {
  if (isLive()) return getLiveProductAvgVolume(storeId, productId);
  const { db } = getState();
  const cutoff = Date.now() - 30 * 24 * 3600 * 1000;
  let qtyTotal = 0;
  for (const ord of db.orders) {
    if (
      ord.store_id === storeId &&
      ord.status_pesanan === 'completed' &&
      ord.status_bayar === 'paid' &&
      new Date(ord.created_at).getTime() >= cutoff
    ) {
      for (const item of ord.items) {
        if (item.product_id === productId) qtyTotal += item.qty;
      }
    }
  }
  if (qtyTotal > 0) {
    return { value: qtyTotal / 30, source: 'demo-orders' };
  }
  return { value: 15, source: 'default-estimate' };
}

// ============================================================================
// NOTIFICATIONS
// ============================================================================

export function fetchNotifications() {
  if (isLive()) return getLiveNotifications();
  const { db } = getState();
  const profile = getCurrentProfile();
  if (!profile) return [];
  return db.notifications
    .filter((n) => n.user_id === profile.id)
    .sort((a, b) => new Date(b.created_at) - new Date(a.created_at));
}

export async function markNotificationRead(notificationId) {
  if (!notificationId) throw new Error('Notifikasi tidak valid.');
  if (isLive()) return liveMarkNotificationRead(notificationId);
  const state = getState();
  const profile = getCurrentProfile();
  if (!profile) throw new Error('Silakan masuk terlebih dahulu.');
  const target = state.db.notifications.find(
    (notification) => notification.id === notificationId && notification.user_id === profile.id
  );
  if (target) {
    target.sudah_dibaca = true;
    persistDb();
  }
}

export async function markAllNotificationsRead() {
  if (isLive()) return liveMarkAllNotificationsRead();
  const state = getState();
  const profile = getCurrentProfile();
  if (!profile) return;
  for (const n of state.db.notifications) {
    if (n.user_id === profile.id) n.sudah_dibaca = true;
  }
  persistDb();
}

// ============================================================================
// ADMIN OPERATIONS
// ============================================================================

export function adminVerifyStore(storeId, decision, alasan = '') {
  if (isLive()) return liveAdminVerifyStore(storeId, decision, alasan);
  const state = getState();
  const store = state.db.stores.find((s) => s.id === storeId);
  if (!store) throw new Error('Toko tidak ditemukan.');

  if (decision === 'approved') {
    store.status_verifikasi = 'approved';
    store.alasan_tolak = null;
  } else if (decision === 'rejected') {
    const clean = (alasan || '').trim();
    if (!clean) throw new Error('Alasan penolakan wajib diisi.');
    store.status_verifikasi = 'rejected';
    store.alasan_tolak = clean;
  }
  persistDb();
  return store;
}

export function adminToggleReviewVisibility(reviewId) {
  if (isLive()) return liveAdminToggleReview(reviewId);
  const state = getState();
  const rev = state.db.reviews.find((r) => r.id === reviewId);
  if (!rev) throw new Error('Ulasan tidak ditemukan.');
  rev.disembunyikan = !rev.disembunyikan;
  persistDb();
  return rev;
}

export function adminSaveVenue(venueInput) {
  if (isLive()) return liveAdminSaveVenue(venueInput);
  const state = getState();
  const nama = (venueInput.nama || '').trim();
  const alamat = (venueInput.alamat || '').trim();
  const area = (venueInput.area || '').trim();
  const mapsUrl = (venueInput.maps_url || '').trim();

  if (!nama || !alamat || !area) throw new Error('Nama, alamat, dan area foodcourt wajib diisi.');
  if (!isValidGoogleMapsUrl(mapsUrl)) {
    throw new Error('Link Google Maps wajib menggunakan HTTPS Google Maps.');
  }

  const slug = slugify(venueInput.slug || nama);
  let venue;
  if (venueInput.id) {
    venue = state.db.venues.find((v) => v.id === venueInput.id);
    if (!venue) throw new Error('Foodcourt tidak ditemukan.');
    Object.assign(venue, { nama, slug, alamat, area, maps_url: mapsUrl });
  } else {
    venue = {
      id: makeId('venue'),
      nama,
      slug,
      alamat,
      area,
      maps_url: mapsUrl,
      logo_url: '',
      foto_url: '',
      jam_buka: {
        '0': { open: '09:00', close: '22:00', closed: false },
        '1': { open: '09:00', close: '22:00', closed: false },
        '2': { open: '09:00', close: '22:00', closed: false },
        '3': { open: '09:00', close: '22:00', closed: false },
        '4': { open: '09:00', close: '22:00', closed: false },
        '5': { open: '09:00', close: '22:00', closed: false },
        '6': { open: '09:00', close: '22:00', closed: false },
      },
      durasi_meja_menit: 90,
    };
    state.db.venues.push(venue);
  }

  persistDb();
  return venue;
}

export async function prepareStoreReport(storeId, options = {}) {
  if (isLive()) return liveEnsureReport(storeId, options);
  return getStoreReport(storeId, options);
}

export async function sweepExpiredPayments() {
  if (isLive()) return liveRunExpiry();
  return 0;
}
