/**
 * liveBackend.js — jembatan mode live Supabase untuk auth + marketplace.
 *
 * Frontend ini merender halaman secara sinkron, sedangkan backend/api.js
 * sepenuhnya async. Agar tidak perlu mengubah seluruh view, modul ini
 * memuat data marketplace sekali saat aplikasi dibuka (bootstrap) lalu
 * menyimpannya sebagai cache. View tetap membaca cache secara sinkron.
 *
 * Yang sudah live:
 *   - login / logout / sesi / profil (Supabase Auth)
 *   - daftar foodcourt, daftar toko, detail toko, produk, ulasan, meja
 *   - pendaftaran pelanggan & pemilik + pembuatan profil toko
 *   - checkout, riwayat pesanan, bukti bayar, konfirmasi/tolak, ulasan
 *   - pengaturan QRIS/rekening toko, notifikasi, ringkasan laporan
 *
 * POS, simulasi bisnis, dan admin masih memakai data demo.
 */

import { getState, persistActiveVenueBooking, persistSession } from './state.js';
import { isStoreOpenNow } from './utils.js';

const DEMO_ACCOUNTS = {
  customer: { noWa: '6281300000001', password: 'password123' },
  owner: { noWa: '6281200000001', password: 'password123' },
  admin: { noWa: '6281100000001', password: 'password123' },
};

const live = {
  enabled: false,
  ready: false,
  error: null,
  api: null,
  supabase: null,
  profile: null,
  venues: [],
  stores: [],
  storeDetails: new Map(),
  tablesByStore: new Map(),
  sharedTablesByVenue: new Map(),
  myOrders: [],
  storeOrdersByStore: new Map(),
  paymentInfoByStore: new Map(),
  notifications: [],
};

function authErrorMessage(err) {
  const message = String(err?.message || err || '');
  if (/Invalid login credentials/i.test(message)) {
    return 'Nomor WhatsApp atau kata sandi tidak cocok.';
  }
  if (/User already registered/i.test(message)) {
    return 'Nomor WhatsApp ini sudah terdaftar. Silakan masuk.';
  }
  if (/Email not confirmed/i.test(message)) {
    return 'Email internal belum dikonfirmasi. Matikan opsi "Confirm email" di Supabase Auth.';
  }
  if (/email_address_invalid/i.test(message)) {
    return 'Supabase menolak format email internal. Periksa format email semu di backend.';
  }
  if (/over_email_send_rate_limit/i.test(message)) {
    return 'Batas kirim email Supabase tercapai. Matikan "Confirm email" atau tunggu beberapa menit.';
  }
  return message;
}

function defaultJamBuka() {
  const day = { open: '09:00', close: '21:00', closed: false };
  return { '0': { ...day }, '1': { ...day }, '2': { ...day }, '3': { ...day }, '4': { ...day }, '5': { ...day }, '6': { ...day } };
}

function mapTable(row) {
  const id = row.table_id || row.id || null;
  return {
    ...row,
    id,
    table_id: id,
  };
}

function syncLocalSession(profile) {
  const state = getState();
  state.session.userId = profile?.id || null;
  persistSession();
}

function sortStores(list, sortBy) {
  const sorted = list.slice();
  if (sortBy === 'newest') {
    sorted.sort((a, b) => new Date(b.created_at || 0) - new Date(a.created_at || 0));
  } else if (sortBy === 'az') {
    sorted.sort((a, b) => (a.nama || '').localeCompare(b.nama || '', 'id'));
  } else {
    sorted.sort((a, b) => (b.rating_avg || 0) - (a.rating_avg || 0) || (b.rating_count || 0) - (a.rating_count || 0));
  }
  return sorted;
}

async function loadMarketplaceData() {
  const { api, supabase } = live;
  const [venuesRes, storesRes] = await Promise.all([
    supabase.from('venues').select('*').order('nama', { ascending: true }),
    api.fetchMarketplaceStores({ page: 1, pageSize: 200 }),
  ]);

  if (venuesRes.error) throw venuesRes.error;

  const venues = venuesRes.data || [];
  const stores = storesRes.stores || [];
  const venueById = new Map(venues.map((v) => [v.id, v]));
  const sharedTablesByVenue = new Map();

  const enrichedStores = stores.map((store) => ({
    ...store,
    venue: store.venue || (store.venue_id ? venueById.get(store.venue_id) || null : null),
    isOpenNow: isStoreOpenNow(store.jam_buka),
  }));

  const details = await Promise.all(
    enrichedStores.map(async (store) => {
      try {
        return { slug: store.slug, detail: await api.fetchStoreDetail(store.slug) };
      } catch (err) {
        console.warn('[live] gagal memuat detail toko', store.slug, err);
        return { slug: store.slug, detail: null };
      }
    })
  );
  const detailBySlug = new Map(details.map((item) => [item.slug, item.detail]));

  const tablesByStore = new Map();
  await Promise.all(
    enrichedStores.map(async (store) => {
      // Meja hanya untuk kedai non-foodcourt yang mengaktifkan nomor meja
      if (store.venue_id || !store.pakai_nomor_meja) {
        tablesByStore.set(store.id, []);
        return;
      }
      let tables = [];
      try {
        const available = await api.getAvailableTables(store.id);
        tables = (available || []).map(mapTable);
      } catch (err) {
        console.warn('[live] gagal memuat meja toko', store.slug, err);
      }
      tablesByStore.set(store.id, tables);
    })
  );

  const storeDetails = new Map();
  for (const store of enrichedStores) {
    const detail = detailBySlug.get(store.slug);
    if (!detail) {
      storeDetails.set(store.slug, null);
      continue;
    }
    storeDetails.set(store.slug, {
      store: {
        ...store,
        ...detail.store,
        venue: store.venue,
        isOpenNow: store.isOpenNow,
      },
      products: detail.products || [],
      reviews: detail.reviews || [],
      tables: tablesByStore.get(store.id) || [],
    });
  }

  const enrichedVenues = venues.map((venue) => ({
    ...venue,
    storeCount: enrichedStores.filter((store) => store.venue_id === venue.id).length,
    tableCount: 0,
  }));

  live.venues = enrichedVenues;
  live.stores = enrichedStores;
  live.storeDetails = storeDetails;
  live.tablesByStore = tablesByStore;
  live.sharedTablesByVenue = sharedTablesByVenue;
}

export function isLive() {
  return live.enabled;
}

export function getLiveError() {
  return live.error;
}

export function getLiveProfile() {
  return live.profile;
}

export function getLiveVenues() {
  return live.venues;
}

export function getLiveStores() {
  return live.stores;
}

export function getLiveStoreDetail(slug) {
  return live.storeDetails.get(slug) || null;
}

export function getLiveTables(storeId) {
  return live.tablesByStore.get(storeId) || [];
}

export function getLiveSharedTables(venueId) {
  return live.sharedTablesByVenue.get(venueId) || [];
}

/**
 * Memuat sesi + seluruh data marketplace dari Supabase.
 * @returns {Promise<boolean>} true jika mode live aktif.
 */
export async function bootstrapLive() {
  if (typeof window === 'undefined' || !window.FINDINEER_USE_SUPABASE) return false;

  try {
    const api = await import('../../backend/api.js');
    const { supabase } = await import('../../backend/supabaseClient.js');
    live.api = api;
    live.supabase = supabase;

    const session = await api.getSession();
    if (session?.user) {
      live.profile = await api.getCurrentProfile();
      syncLocalSession(live.profile);
    }

    await loadMarketplaceData();
    await loadUserData();
    live.enabled = true;
    live.ready = true;
    live.error = null;
    return true;
  } catch (err) {
    console.warn('[live] Supabase tidak aktif, memakai data demo:', err);
    live.enabled = false;
    live.ready = true;
    live.error = err;
    return false;
  }
}

export async function refreshLiveMarketplace() {
  if (!live.enabled) return;
  await loadMarketplaceData();
}

export async function liveSignIn({ noWa, password }) {
  try {
    await live.api.signInWithWa({ noWa, password });
  } catch (err) {
    throw new Error(authErrorMessage(err));
  }
  live.profile = await live.api.getCurrentProfile();
  syncLocalSession(live.profile);
  await loadUserData();
  return live.profile;
}

export async function liveSignUpAccount({ nama, noWa, password, role = 'customer' }) {
  try {
    await live.api.signUpCustomer({ nama, noWa, password });
  } catch (err) {
    throw new Error(authErrorMessage(err));
  }

  if (role === 'owner') {
    const { error } = await live.supabase.rpc('upgrade_to_owner', {
      p_nama: nama,
      p_no_wa: noWa,
    });
    if (error) throw new Error(authErrorMessage(error));
  }

  live.profile = await live.api.getCurrentProfile();
  syncLocalSession(live.profile);
  await loadUserData();
  return live.profile;
}

export async function liveSignOut() {
  await live.api.signOut();
  live.profile = null;
  clearUserData();
  syncLocalSession(null);
}

export async function liveDemoLogin(role) {
  const account = DEMO_ACCOUNTS[role];
  if (!account) throw new Error('Akun demo tidak ditemukan.');
  return liveSignIn(account);
}

export async function liveRegisterOrUpdateStore(input) {
  if (!live.profile) throw new Error('Silakan masuk terlebih dahulu.');

  const existing = live.profile.store || null;
  const venueId = input.venue_id || null;
  const pakaiNomorMeja = venueId ? false : Boolean(input.pakai_nomor_meja ?? existing?.pakai_nomor_meja ?? false);
  const durasiMejaMenit = Math.max(15, Number(input.durasi_meja_menit ?? existing?.durasi_meja_menit ?? 90) || 90);
  const storeData = {
    nama: input.nama,
    kategori: input.kategori,
    deskripsi: input.deskripsi,
    alamat: input.alamat,
    area: input.area,
    maps_url: input.maps_url,
    logo_url: input.logo_url,
    foto_url: input.foto_url,
    mode_toko: input.mode_toko,
    venue_id: venueId,
    jam_buka: input.jam_buka || existing?.jam_buka || defaultJamBuka(),
    pakai_nomor_meja: pakaiNomorMeja,
    durasi_meja_menit: durasiMejaMenit,
    metode_aktif:
      input.metode_aktif ||
      existing?.metode_aktif || {
        take_away: true,
        dine_in: true,
        pre_order: false,
        bayar_kasir: true,
      },
    preorder_min_jam: input.preorder_min_jam ?? existing?.preorder_min_jam ?? 24,
  };

  let store;
  if (existing) {
    const { data, error } = await live.supabase
      .from('stores')
      .update(storeData)
      .eq('owner_id', live.profile.id)
      .select()
      .single();
    if (error) throw error;
    store = data;
  } else {
    store = await live.api.registerOwner({
      nama: live.profile.nama,
      noWa: live.profile.no_wa,
      storeData,
    });
  }

  // Sinkronkan baris `store_tables` untuk toko mandiri (non-foodcourt)
  try {
    const syncedTables = await live.api.syncStoreTables(store.id, {
      enabled: Boolean(!store.venue_id && store.pakai_nomor_meja),
      tableCount: input.table_count,
    });
    live.tablesByStore.set(store.id, (syncedTables || []).map(mapTable));
  } catch (err) {
    console.warn('[live] gagal menyelaraskan meja toko', store.id, err);
  }

  live.profile = { ...live.profile, store };
  syncLocalSession(live.profile);

  try {
    await loadMarketplaceData();
    if (store.id && !store.venue_id && store.pakai_nomor_meja && !live.tablesByStore.get(store.id)?.length) {
      const ownerTables = await live.api.fetchOwnerStoreTables(store.id);
      live.tablesByStore.set(store.id, (ownerTables || []).map(mapTable));
    }
  } catch (err) {
    console.warn('[live] gagal menyegarkan marketplace setelah simpan toko', err);
  }

  return store;
}

// ==========================================================================
// PESANAN, PEMBAYARAN, ULASAN, NOTIFIKASI
// ==========================================================================

function firstOf(value) {
  if (Array.isArray(value)) return value[0] || null;
  return value || null;
}

function dataUrlToFile(dataUrl, baseName = 'image') {
  const match = /^data:([^;,]+)?(;base64)?,(.*)$/s.exec(dataUrl || '');
  if (!match) throw new Error('Format gambar tidak dikenali.');
  const mime = match[1] || 'image/jpeg';
  const raw = match[2] ? atob(match[3]) : decodeURIComponent(match[3]);
  const bytes = new Uint8Array(raw.length);
  for (let i = 0; i < raw.length; i++) bytes[i] = raw.charCodeAt(i);
  const ext = { 'image/jpeg': 'jpg', 'image/png': 'png', 'image/webp': 'webp' }[mime] || 'jpg';
  return new File([bytes], `${baseName}.${ext}`, { type: mime });
}

function mapOrder(row) {
  const payment = firstOf(row.payments);
  const review = firstOf(row.reviews);
  const booking = firstOf(row.table_bookings);
  const tableRow = booking?.store_tables || null;
  return {
    ...row,
    store: row.stores || null,
    items: Array.isArray(row.order_items) ? row.order_items : [],
    payment,
    review,
    paymentInfo: live.paymentInfoByStore.get(row.store_id) || null,
    table_nomor: tableRow?.nomor ?? row.table_nomor ?? null,
    nomor_antrean: row.nomor_antrean ?? null,
    booking,
    quick_messages: [],
  };
}

function attachQuickMessages(orders) {
  for (const order of orders) {
    order.quick_messages = live.notifications
      .filter((n) => n.order_id === order.id && /^Pesan dari /i.test(n.judul || ''))
      .map((n) => ({ isi: n.isi, created_at: n.created_at }))
      .sort((a, b) => new Date(a.created_at) - new Date(b.created_at));
  }
}

async function attachProofUrls(orders) {
  await Promise.all(
    orders.map(async (order) => {
      const path = order.payment?.bukti_path;
      if (!path || order.payment.bukti_url) return;
      try {
        order.payment.bukti_url = await live.api.getPaymentProofUrl(path, 3600);
      } catch (err) {
        console.warn('[live] gagal membuat tautan bukti bayar', order.kode, err);
      }
    })
  );
}

function clearUserData() {
  live.myOrders = [];
  live.storeOrdersByStore = new Map();
  live.paymentInfoByStore = new Map();
  live.notifications = [];
}

async function loadNotifications() {
  if (!live.profile) {
    live.notifications = [];
    return;
  }
  try {
    live.notifications = await live.api.fetchNotifications();
  } catch (err) {
    console.warn('[live] gagal memuat notifikasi', err);
    live.notifications = [];
  }
}

async function loadPaymentInfo(storeIds) {
  const ids = [...new Set(storeIds.filter(Boolean))];
  await Promise.all(
    ids.map(async (storeId) => {
      if (live.paymentInfoByStore.has(storeId)) return;
      try {
        live.paymentInfoByStore.set(storeId, await live.api.getStorePaymentInfo(storeId));
      } catch (err) {
        console.warn('[live] gagal memuat info pembayaran toko', storeId, err);
        live.paymentInfoByStore.set(storeId, null);
      }
    })
  );
}

async function loadMyOrders() {
  if (!live.profile) {
    live.myOrders = [];
    return;
  }
  try {
    const rows = await live.api.fetchMyOrders();
    await loadPaymentInfo(rows.map((row) => row.store_id));
    const orders = rows.map(mapOrder);
    await attachProofUrls(orders);
    attachQuickMessages(orders);
    live.myOrders = orders;
    syncActiveVenueBooking();
  } catch (err) {
    console.warn('[live] gagal memuat pesanan pelanggan', err);
    live.myOrders = [];
  }
}

function syncActiveVenueBooking() {
  persistActiveVenueBooking(null);
}

async function loadStoreOrders(storeId) {
  if (!live.profile || !storeId) return;
  try {
    const rows = await live.api.fetchStoreOrders(storeId);
    await loadPaymentInfo([storeId]);
    const orders = rows.map(mapOrder);
    await attachProofUrls(orders);
    attachQuickMessages(orders);
    live.storeOrdersByStore.set(storeId, orders);
  } catch (err) {
    console.warn('[live] gagal memuat pesanan toko', storeId, err);
  }
}

async function loadUserData() {
  clearUserData();
  if (!live.profile) return;
  await loadNotifications();
  if (live.profile.role === 'owner') {
    persistActiveVenueBooking(null);
    const store = live.profile.store;
    if (store?.id) {
      await loadStoreOrders(store.id);
      if (!store.venue_id && store.pakai_nomor_meja) {
        try {
          const ownerTables = await live.api.fetchOwnerStoreTables(store.id);
          live.tablesByStore.set(store.id, (ownerTables || []).map(mapTable));
        } catch (err) {
          console.warn('[live] gagal memuat meja pemilik', store.id, err);
        }
      }
    }
    return;
  }
  if (live.profile.role === 'customer') {
    await loadMyOrders();
  }
}

async function refreshOrderData(storeId = null) {
  await loadNotifications();
  if (!live.profile) return;
  if (live.profile.role === 'owner') {
    const target = storeId || live.profile.store?.id;
    if (target) await loadStoreOrders(target);
    return;
  }
  if (live.profile.role === 'customer') await loadMyOrders();
}

async function refreshLiveStoreById(storeId) {
  const index = live.stores.findIndex((s) => s.id === storeId);
  const base = index >= 0 ? live.stores[index] : null;
  if (!base) return;
  try {
    const detail = await live.api.fetchStoreDetail(base.slug);
    let tables = [];
    if (!base.venue_id && base.pakai_nomor_meja) {
      try {
        tables = ((await live.api.getAvailableTables(storeId)) || []).map(mapTable);
      } catch (err) {
        console.warn('[live] gagal menyegarkan meja toko', base.slug, err);
      }
    }
    live.tablesByStore.set(storeId, tables);
    if (!detail) return;
    const merged = {
      ...base,
      ...detail.store,
      venue: base.venue,
      isOpenNow: isStoreOpenNow(detail.store?.jam_buka || base.jam_buka),
    };
    live.stores[index] = merged;
    live.storeDetails.set(base.slug, {
      store: merged,
      products: detail.products || [],
      reviews: detail.reviews || [],
      tables,
    });
  } catch (err) {
    console.warn('[live] gagal menyegarkan detail toko', base.slug, err);
  }
}

export function getLiveMyOrders() {
  return live.myOrders;
}

export function getLiveStoreOrders(storeId) {
  return live.storeOrdersByStore.get(storeId) || [];
}

export function getLivePaymentInfo(storeId) {
  return live.paymentInfoByStore.get(storeId) || null;
}

export function getLiveNotifications() {
  return live.notifications;
}

export async function liveCreateOrder(input) {
  if (!live.profile) throw new Error('Silakan masuk atau daftar sebelum membuat pesanan.');
  const result = await live.api.createOrder(input);
  await Promise.all([refreshOrderData(), refreshLiveStoreById(input.storeId)]);
  const created =
    live.myOrders.find((order) => order.id === result.order_id) || {
      id: result.order_id,
      kode: result.kode,
      store_id: input.storeId,
      customer_id: live.profile.id,
      sumber: 'online',
      mode_layanan: input.modeLayanan,
      waktu_ambil: input.waktuAmbil || null,
      nomor_antrean: result.nomor_antrean ?? null,
      nama_pelanggan: live.profile.nama,
      no_wa_pelanggan: live.profile.no_wa,
      catatan: input.catatan || null,
      status_pesanan: result.status_pesanan || 'placed',
      status_bayar: result.status_bayar || 'unpaid',
      total: result.total ?? 0,
      created_at: new Date().toISOString(),
      items: [],
      payment: {
        metode: result.metode_bayar || input.paymentChannel,
        nominal: result.total ?? 0,
        status: result.status_bayar || 'unpaid',
      },
      paymentInfo: getLivePaymentInfo(input.storeId),
      review: null,
      quick_messages: [],
      table_nomor: null,
    };
  return created;
}

export async function liveUploadPaymentProof(orderId, file) {
  await live.api.uploadPaymentProof(orderId, file);
  await refreshOrderData();
  return (
    live.myOrders.find((order) => order.id === orderId) || {
      id: orderId,
      kode: orderId,
    }
  );
}

export async function liveSubmitReview({ orderId, storeId, rating, komentar = '' }) {
  const review = await live.api.submitReview({ orderId, storeId, rating, komentar });
  await Promise.all([refreshOrderData(), refreshLiveStoreById(storeId)]);
  return review;
}

export async function liveConfirmPayment(orderId) {
  await live.api.confirmPayment(orderId);
  await refreshOrderData();
  return findOrder(orderId);
}

export async function liveRejectPaymentProof(orderId, alasan) {
  await live.api.rejectPaymentProof(orderId, alasan);
  await refreshOrderData();
  return findOrder(orderId);
}

export async function liveUpdateOrderStatus(orderId, nextStatus, alasanTolak = null) {
  await live.api.updateOrderStatus(orderId, nextStatus, alasanTolak);
  await refreshOrderData();
  return findOrder(orderId);
}

export async function liveSendQuickMessage(storeId, pesan, orderId = null) {
  return live.api.sendQuickMessage(storeId, pesan, orderId);
}

export async function liveSaveStorePaymentSettings(storeId, input) {
  const settings = { ...input };
  if (typeof settings.qrisUrl === 'string' && settings.qrisUrl.startsWith('data:')) {
    settings.qrisUrl = await live.api.uploadStoreQris(storeId, dataUrlToFile(settings.qrisUrl, 'qris'));
  }
  await live.api.saveStorePaymentSettings(storeId, settings);
  try {
    const info = await live.api.getStorePaymentInfo(storeId);
    live.paymentInfoByStore.set(storeId, info);
  } catch (err) {
    console.warn('[live] gagal menyegarkan info pembayaran', err);
  }
  if (live.profile?.store?.id === storeId) {
    live.profile = {
      ...live.profile,
      store: { ...live.profile.store, metode_bayar_aktif: input.metodeAktif },
    };
  }
  return getLivePaymentInfo(storeId);
}

export async function liveMarkAllNotificationsRead() {
  if (!live.profile) return;
  const unread = live.notifications.filter((n) => !n.sudah_dibaca);
  if (unread.length) {
    const { error } = await live.supabase
      .from('notifications')
      .update({ sudah_dibaca: true })
      .eq('user_id', live.profile.id)
      .eq('sudah_dibaca', false);
    if (error) throw error;
  }
  live.notifications = live.notifications.map((n) =>
    n.user_id === live.profile.id ? { ...n, sudah_dibaca: true } : n
  );
}

function findOrder(orderId) {
  const fromCustomer = live.myOrders.find((order) => order.id === orderId);
  if (fromCustomer) return fromCustomer;
  for (const orders of live.storeOrdersByStore.values()) {
    const found = orders.find((order) => order.id === orderId);
    if (found) return found;
  }
  return { id: orderId, kode: orderId };
}
