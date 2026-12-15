/**
 * liveBackend.js — Jembatan mode live Supabase untuk auth, marketplace, owner, POS & admin.
 * Menyimpan cache agar view tetap sinkron sambil menyelaraskan state.db.
 */

import { getState, notifyState, persistActiveVenueBooking, persistSession } from '../state.js';
import { dataUrlToFile, isStoreOpenNow } from '../utils.js';

let activeAuthOp = 0;

function withTimeout(promise, ms = 8500, label = 'Permintaan jaringan kehabisan waktu.') {
  return Promise.race([
    promise,
    new Promise((_, reject) => setTimeout(() => reject(new Error(label)), ms)),
  ]);
}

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
  ownerProductsByStore: new Map(),
  expensesByStore: new Map(),
  reportsByKey: new Map(),
  productAvgVolByKey: new Map(),
  simulationTrackingByStore: new Map(),
  adminStores: [],
  adminProfiles: [],
  adminReviews: [],
  adminTables: [],
  paymentTimeoutMinutes: 60,
  lastExpiryCheck: 0,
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
    return 'Konfirmasi akun email belum aktif. Hubungi admin sistem jika kendala berlanjut.';
  }
  if (/email_address_invalid/i.test(message)) {
    return 'Format identitas WhatsApp belum diterima oleh layanan autentikasi.';
  }
  if (/over_email_send_rate_limit/i.test(message)) {
    return 'Batas percobaan masuk sementara tercapai. Tunggu beberapa menit lalu coba lagi.';
  }
  return message;
}

function defaultJamBuka() {
  const day = { open: '09:00', close: '21:00', closed: false };
  return { '0': { ...day }, '1': { ...day }, '2': { ...day }, '3': { ...day }, '4': { ...day }, '5': { ...day }, '6': { ...day } };
}

function isDataUrl(value) {
  return typeof value === 'string' && value.startsWith('data:image/');
}

async function uploadStoreImage(storeId, folder, dataUrl, baseName) {
  const file = dataUrlToFile(dataUrl, baseName);
  const ext = (file.name.split('.').pop() || 'jpg').toLowerCase();
  return live.api.uploadMedia(`stores/${storeId}/${folder}/${baseName}-${Date.now()}.${ext}`, file);
}

async function uploadOwnerImage(userId, dataUrl, baseName) {
  const file = dataUrlToFile(dataUrl, baseName);
  const ext = (file.name.split('.').pop() || 'jpg').toLowerCase();
  return live.api.uploadPreRegisterMedia(userId, `${baseName}-${Date.now()}.${ext}`, file);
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

export async function bootstrapLive() {
  if (typeof window === 'undefined' || !window.FINDINEER_USE_SUPABASE) return false;
  const op = ++activeAuthOp;

  try {
    const api = await import('../../../backend/api.js');
    const { supabase } = await import('../../../backend/supabaseClient.js');
    if (op !== activeAuthOp) return live.enabled;
    live.api = api;
    live.supabase = supabase;

    const session = await withTimeout(api.getSession(), 6500);
    if (op !== activeAuthOp) return live.enabled;
    if (session?.user) {
      live.profile = await withTimeout(api.getCurrentProfile(), 6500);
      if (op !== activeAuthOp) return live.enabled;
      syncLocalSession(live.profile);
    }

    await withTimeout(loadMarketplaceData(), 8500);
    if (op !== activeAuthOp) return live.enabled;
    await withTimeout(loadUserData(op), 8500);
    if (op !== activeAuthOp) return live.enabled;
    live.enabled = true;
    live.ready = true;
    live.error = null;

    hydrateLocalDb();
    startRealtime();
    setTimeout(() => {
      if (op === activeAuthOp) maybeExpirePayments(true).catch(() => {});
    }, 500);
    return true;
  } catch (err) {
    console.warn('[live] gagal menyiapkan koneksi Supabase:', err);
    live.enabled = false;
    live.ready = true;
    live.error = err;
    return false;
  }
}

export async function refreshLiveMarketplace() {
  if (!live.enabled) return;
  await loadMarketplaceData();
  hydrateLocalDb();
  notifyState();
}

export async function liveSignIn({ noWa, password }) {
  const op = ++activeAuthOp;
  cleanupRealtime();
  clearUserData();
  live.profile = null;
  syncLocalSession(null);

  try {
    await withTimeout(live.api.signInWithWa({ noWa, password }), 8500);
  } catch (err) {
    throw new Error(authErrorMessage(err));
  }
  if (op !== activeAuthOp) return live.profile;

  const nextProfile = await withTimeout(live.api.getCurrentProfile(), 8500);
  if (op !== activeAuthOp) return live.profile;
  live.profile = nextProfile;
  syncLocalSession(live.profile);
  await loadUserData(op);
  if (op !== activeAuthOp) return live.profile;
  hydrateLocalDb();
  startRealtime();
  setTimeout(() => {
    if (op === activeAuthOp) maybeExpirePayments(true).catch(() => {});
  }, 500);
  return live.profile;
}

export async function liveSignUpAccount({ nama, noWa, password, role = 'customer' }) {
  const op = ++activeAuthOp;
  cleanupRealtime();
  clearUserData();
  live.profile = null;

  try {
    await withTimeout(live.api.signUpCustomer({ nama, noWa, password }), 8500);
  } catch (err) {
    throw new Error(authErrorMessage(err));
  }
  if (op !== activeAuthOp) return live.profile;

  if (role === 'owner') {
    const { error } = await live.supabase.rpc('upgrade_to_owner', {
      p_nama: nama,
      p_no_wa: noWa,
    });
    if (error) throw new Error(authErrorMessage(error));
  }
  if (op !== activeAuthOp) return live.profile;

  const nextProfile = await withTimeout(live.api.getCurrentProfile(), 8500);
  if (op !== activeAuthOp) return live.profile;
  live.profile = nextProfile;
  syncLocalSession(live.profile);
  await loadUserData(op);
  if (op !== activeAuthOp) return live.profile;
  hydrateLocalDb();
  startRealtime();
  return live.profile;
}

export async function liveSignOut() {
  ++activeAuthOp;
  cleanupRealtime();
  live.profile = null;
  clearUserData();
  syncLocalSession(null);
  hydrateLocalDb();
  try {
    await withTimeout(live.api.signOut(), 4000);
  } catch {
    // Lokal sesi sudah dibersihkan
  }
}

export async function liveDemoLogin(role) {
  const account = DEMO_ACCOUNTS[role];
  if (!account) throw new Error('Akun demo tidak ditemukan.');
  return liveSignIn(account);
}

export async function liveUpdateProfileName(nama) {
  if (!live.profile) throw new Error('Silakan masuk terlebih dahulu.');
  const clean = (nama || '').trim();
  if (!clean) throw new Error('Nama lengkap wajib diisi.');
  const { data, error } = await live.supabase
    .from('profiles')
    .update({ nama: clean })
    .eq('id', live.profile.id)
    .select()
    .single();
  if (error) throw error;
  live.profile = { ...live.profile, ...data };
  hydrateLocalDb();
  notifyState();
  return live.profile;
}

export async function liveRegisterOrUpdateStore(input) {
  if (!live.profile) throw new Error('Silakan masuk terlebih dahulu.');

  const existing = live.profile.store || null;
  const venueId = input.venue_id || null;
  const pakaiNomorMeja = venueId ? false : Boolean(input.pakai_nomor_meja ?? existing?.pakai_nomor_meja ?? false);
  const durasiMejaMenit = Math.max(15, Number(input.durasi_meja_menit ?? existing?.durasi_meja_menit ?? 90) || 90);

  let nextLogo = input.logo_url !== undefined ? input.logo_url : existing?.logo_url || '';
  let nextBanner = input.foto_url !== undefined ? input.foto_url : existing?.foto_url || null;
  if (nextBanner === '') nextBanner = null;

  if (isDataUrl(nextLogo)) {
    nextLogo = existing
      ? await uploadStoreImage(existing.id, 'brand', nextLogo, 'logo')
      : await uploadOwnerImage(live.profile.id, nextLogo, 'logo');
  }
  if (isDataUrl(nextBanner)) {
    nextBanner = existing
      ? await uploadStoreImage(existing.id, 'brand', nextBanner, 'banner')
      : await uploadOwnerImage(live.profile.id, nextBanner, 'banner');
  }

  const storeData = {
    nama: input.nama,
    kategori: input.kategori,
    deskripsi: input.deskripsi,
    alamat: input.alamat,
    area: input.area,
    maps_url: input.maps_url,
    logo_url: nextLogo,
    foto_url: nextBanner,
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
    if (storeData.mode_toko === 'private') {
      storeData.status_verifikasi = 'approved';
      storeData.alasan_tolak = null;
    } else if (existing.mode_toko === 'private') {
      storeData.status_verifikasi = 'pending';
      storeData.alasan_tolak = null;
    }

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

  let tableSyncError = null;
  try {
    const syncedTables = await live.api.syncStoreTables(store.id, {
      enabled: Boolean(!store.venue_id && store.pakai_nomor_meja),
      tableCount: input.table_count,
    });
    live.tablesByStore.set(store.id, (syncedTables || []).map(mapTable));
  } catch (err) {
    console.warn('[live] gagal menyelaraskan meja toko', store.id, err);
    tableSyncError = err;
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

  try {
    await loadUserData();
  } catch (err) {
    console.warn('[live] gagal menyegarkan workspace setelah simpan toko', err);
  }
  hydrateLocalDb();
  notifyState();

  if (tableSyncError) {
    const detail = tableSyncError instanceof Error ? tableSyncError.message : String(tableSyncError);
    throw new Error(`Toko berhasil disimpan, tetapi sinkronisasi meja gagal: ${detail}`);
  }

  return store;
}

function firstOf(value) {
  if (Array.isArray(value)) return value[0] || null;
  return value || null;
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
  live.ownerProductsByStore = new Map();
  live.expensesByStore = new Map();
  live.reportsByKey = new Map();
  live.productAvgVolByKey = new Map();
  live.adminStores = [];
  live.adminProfiles = [];
  live.adminReviews = [];
  live.adminTables = [];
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
    persistActiveVenueBooking(null);
  } catch (err) {
    console.warn('[live] gagal memuat pesanan pelanggan', err);
    live.myOrders = [];
  }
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

function jakartaToday() {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Jakarta',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(new Date());
}

function addDays(dateStr, delta) {
  const d = new Date(`${dateStr}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + delta);
  return d.toISOString().slice(0, 10);
}

function reportRange(period = '7d', customStart = null, customEnd = null) {
  const today = jakartaToday();
  if (period === 'today') return { start: today, end: today };
  if (period === '30d') return { start: addDays(today, -29), end: today };
  if (period === 'custom' && customStart && customEnd) {
    return { start: customStart, end: customEnd };
  }
  return { start: addDays(today, -6), end: today };
}

function reportCacheKey(storeId, { period = '7d', source = 'all', customStart = null, customEnd = null } = {}) {
  const start = period === 'custom' ? customStart || '' : '';
  const end = period === 'custom' ? customEnd || '' : '';
  return `${storeId}|${period}|${source}|${start}|${end}`;
}

function emptyReport() {
  return {
    omzet: 0,
    hpp: 0,
    labaKotor: 0,
    biayaOps: 0,
    totalMonthlyExpenses: 0,
    estLabaBersih: 0,
    transaksi: 0,
    dailySeries: [],
    dailySeriesAll: [],
    hourlyBuckets: Array.from({ length: 13 }, (_, idx) => ({ hour: idx + 9, count: 0 })),
    topProducts: [],
    expenses: [],
  };
}

function mapReport(raw, expenses) {
  const summary = raw?.summary || {};
  const days = Array.isArray(raw?.daily_series) ? raw.daily_series : [];
  const totalDays = days.length;
  const monthKey = jakartaToday().slice(0, 7);
  const monthlyExpenses = (expenses || [])
    .filter((e) => String(e.tanggal || '').slice(0, 7) === monthKey)
    .reduce((sum, e) => sum + Number(e.nominal || 0), 0);

  const dailySeries = days.map((d) => {
    const date = typeof d.tanggal === 'string' ? d.tanggal : String(d.tanggal || '').slice(0, 10);
    const dt = new Date(`${date}T00:00:00+07:00`);
    const label =
      totalDays <= 7
        ? new Intl.DateTimeFormat('id-ID', { weekday: 'short', timeZone: 'Asia/Jakarta' }).format(dt)
        : new Intl.DateTimeFormat('id-ID', { day: '2-digit', month: 'short', timeZone: 'Asia/Jakarta' }).format(dt);
    return {
      date,
      label,
      online: Number(d.omzet_online) || 0,
      pos: Number(d.omzet_pos) || 0,
    };
  });

  const hourlyBuckets = Array.from({ length: 13 }, (_, idx) => ({ hour: idx + 9, count: 0 }));
  for (const h of raw?.hourly_series || []) {
    const idx = Number(h.jam) - 9;
    if (idx >= 0 && idx < hourlyBuckets.length) {
      hourlyBuckets[idx].count = Number(h.transaksi) || 0;
    }
  }

  const topProducts = (raw?.top_products || []).slice(0, 6).map((p) => ({
    productId: p.product_id || null,
    nama: p.nama || 'Produk',
    qty: Number(p.terjual) || 0,
    omzet: Number(p.omzet) || 0,
    hpp: Number(p.total_hpp) || 0,
    marginPct: Number(p.margin_persen) || 0,
  }));

  return {
    omzet: Number(summary.omzet) || 0,
    hpp: Number(summary.hpp) || 0,
    labaKotor: Number(summary.laba_kotor) || 0,
    biayaOps: Number(summary.biaya_operasional) || 0,
    totalMonthlyExpenses: monthlyExpenses,
    estLabaBersih: Number(summary.estimasi_laba_bersih) || 0,
    transaksi: Number(summary.jumlah_transaksi) || 0,
    dailySeries,
    dailySeriesAll: dailySeries,
    hourlyBuckets,
    topProducts,
    expenses: expenses || [],
  };
}

async function loadOwnerProducts(storeId) {
  try {
    const rows = await live.api.fetchOwnerProducts(storeId);
    live.ownerProductsByStore.set(
      storeId,
      (rows || []).map((p) => ({
        ...p,
        hpp: p.hpp ?? p.product_costs?.hpp ?? null,
        aktif: p.aktif !== false,
      }))
    );
  } catch (err) {
    console.warn('[live] gagal memuat produk pemilik', storeId, err);
    if (!live.ownerProductsByStore.has(storeId)) live.ownerProductsByStore.set(storeId, []);
  }
}

async function loadOwnerExpenses(storeId) {
  try {
    const rows = await live.api.fetchExpenses(storeId);
    live.expensesByStore.set(storeId, rows || []);
  } catch (err) {
    console.warn('[live] gagal memuat biaya operasional', storeId, err);
    if (!live.expensesByStore.has(storeId)) live.expensesByStore.set(storeId, []);
  }
}

async function loadOwnerTables(storeId) {
  const store =
    live.profile?.store?.id === storeId
      ? live.profile.store
      : live.stores.find((s) => s.id === storeId);
  if (!store) return;
  if (store.venue_id) {
    live.tablesByStore.set(storeId, []);
    return;
  }
  try {
    const rows = await live.api.fetchOwnerStoreTables(storeId);
    live.tablesByStore.set(storeId, (rows || []).map(mapTable));
  } catch (err) {
    console.warn('[live] gagal memuat meja pemilik', storeId, err);
    if (!live.tablesByStore.has(storeId)) live.tablesByStore.set(storeId, []);
  }
}

async function loadReport(storeId, options = {}, force = false) {
  const key = reportCacheKey(storeId, options);
  if (!force && live.reportsByKey.has(key)) return live.reportsByKey.get(key);

  const { start, end } = reportRange(options.period, options.customStart, options.customEnd);
  const source = options.source || 'all';
  const expenses = live.expensesByStore.get(storeId) || [];
  try {
    const raw = await live.api.getReport(storeId, start, end, source);
    const mapped = mapReport(raw, expenses);
    live.reportsByKey.set(key, mapped);
    return mapped;
  } catch (err) {
    console.warn('[live] gagal memuat laporan', storeId, options, err);
    const fallback = emptyReport();
    live.reportsByKey.set(key, fallback);
    return fallback;
  }
}

async function loadOwnerData(storeId) {
  if (!storeId) return;
  await loadPaymentInfo([storeId]);
  await Promise.all([
    loadStoreOrders(storeId),
    loadOwnerProducts(storeId),
    loadOwnerExpenses(storeId),
    loadOwnerTables(storeId),
  ]);
  await Promise.all(
    ['today', '7d', '30d'].map((period) => loadReport(storeId, { period, source: 'all' }, true))
  );
}

async function loadAdminData(op = activeAuthOp) {
  if (!live.profile || live.profile.role !== 'admin') return;
  const [stores, profiles, reviews, tablesRes] = await Promise.all([
    withTimeout(live.api.fetchAdminStores(), 7500).catch((err) => {
      console.warn('[live] gagal memuat daftar toko admin', err);
      return [];
    }),
    withTimeout(live.api.fetchAdminProfiles(), 7500).catch((err) => {
      console.warn('[live] gagal memuat profil admin', err);
      return [];
    }),
    withTimeout(live.api.fetchAdminReviews(), 7500).catch((err) => {
      console.warn('[live] gagal memuat ulasan admin', err);
      return [];
    }),
    withTimeout(
      live.supabase
        .from('store_tables')
        .select('*')
        .order('nomor', { ascending: true })
        .then(({ data, error }) => {
          if (error) return [];
          return (data || []).map(mapTable);
        }),
      7500
    ).catch(() => []),
  ]);
  if (op !== activeAuthOp) return;
  live.adminStores = stores;
  live.adminProfiles = profiles;
  live.adminReviews = reviews;
  live.adminTables = tablesRes;
}

function hydrateLocalDb() {
  if (!live.enabled) return;

  const state = getState();
  const db = state.db;

  const storeMap = new Map();
  for (const store of live.stores) storeMap.set(store.id, store);
  if (live.profile?.store) {
    storeMap.set(live.profile.store.id, {
      ...live.profile.store,
      isOpenNow: isStoreOpenNow(live.profile.store.jam_buka),
    });
  }
  for (const store of live.adminStores) storeMap.set(store.id, store);
  db.stores = [...storeMap.values()];

  const productMap = new Map();
  for (const detail of live.storeDetails.values()) {
    for (const product of detail?.products || []) {
      productMap.set(product.id, { ...product, hpp: product.hpp ?? null });
    }
  }
  for (const products of live.ownerProductsByStore.values()) {
    for (const product of products) productMap.set(product.id, { ...product });
  }
  db.products = [...productMap.values()];

  if (live.profile) {
    const profiles = live.profile.role === 'admin'
      ? (live.adminProfiles.length ? live.adminProfiles : [live.profile])
      : [live.profile];
    db.profiles = profiles.map((p) => ({ ...p }));
  } else {
    db.profiles = [];
  }

  const orderMap = new Map();
  for (const order of live.myOrders) orderMap.set(order.id, order);
  for (const orders of live.storeOrdersByStore.values()) {
    for (const order of orders) orderMap.set(order.id, order);
  }
  db.orders = [...orderMap.values()];

  const reviewMap = new Map();
  if (live.profile?.role === 'admin') {
    for (const review of live.adminReviews) reviewMap.set(review.id, review);
  } else {
    for (const detail of live.storeDetails.values()) {
      for (const review of detail?.reviews || []) reviewMap.set(review.id, review);
    }
  }
  db.reviews = [...reviewMap.values()];

  const expenseMap = new Map();
  for (const expenses of live.expensesByStore.values()) {
    for (const expense of expenses) expenseMap.set(expense.id, expense);
  }
  db.expenses = [...expenseMap.values()];

  db.storePaymentInfo = Object.fromEntries(live.paymentInfoByStore.entries());
  db.notifications = live.notifications;

  const tableMap = new Map();
  for (const tables of live.tablesByStore.values()) {
    for (const table of tables) tableMap.set(table.id, table);
  }
  for (const tables of live.sharedTablesByVenue.values()) {
    for (const table of tables) tableMap.set(table.id, table);
  }
  for (const table of live.adminTables) tableMap.set(table.id, table);
  db.storeTables = [...tableMap.values()];
  db.venues = live.venues.map((v) => ({ ...v }));
}

async function maybeExpirePayments(force = false) {
  if (!live.enabled || !live.profile) return 0;
  const now = Date.now();
  if (!force && now - live.lastExpiryCheck < 60_000) return 0;
  live.lastExpiryCheck = now;
  try {
    const count = await live.api.expireUnpaidOrders();
    if (count > 0) await refreshOrderData();
    return count || 0;
  } catch (err) {
    console.warn('[live] gagal membersihkan pembayaran kedaluwarsa', err);
    return 0;
  }
}

let realtimeChannels = [];
let refreshTimer = null;

export function cleanupRealtime() {
  for (const channel of realtimeChannels) {
    try {
      live.supabase?.removeChannel(channel);
    } catch {
      // abaikan
    }
  }
  realtimeChannels = [];
  if (refreshTimer) {
    clearTimeout(refreshTimer);
    refreshTimer = null;
  }
}

function scheduleLiveRefresh() {
  if (refreshTimer) clearTimeout(refreshTimer);
  refreshTimer = setTimeout(async () => {
    refreshTimer = null;
    await refreshOrderData();
    hydrateLocalDb();
    notifyState();
  }, 900);
}

function startRealtime() {
  cleanupRealtime();
  if (!live.enabled || !live.profile || !live.api) return;

  if (live.profile.role === 'owner' && live.profile.store?.id) {
    realtimeChannels.push(live.api.subscribeStoreOrders(live.profile.store.id, scheduleLiveRefresh));
  } else if (live.profile.role === 'customer') {
    realtimeChannels.push(live.api.subscribeCustomerOrders(live.profile.id, scheduleLiveRefresh));
  }
  realtimeChannels.push(live.api.subscribeNotifications(live.profile.id, scheduleLiveRefresh));
}

async function loadUserData(op = activeAuthOp) {
  clearUserData();
  if (!live.profile) {
    hydrateLocalDb();
    return;
  }
  await withTimeout(loadNotifications(), 6000).catch(() => {});
  if (op !== activeAuthOp || !live.profile) return;
  if (live.profile.role === 'owner') {
    persistActiveVenueBooking(null);
    const storeId = live.profile.store?.id;
    if (storeId) {
      await withTimeout(loadOwnerData(storeId), 8500).catch(() => {});
    }
  } else if (live.profile.role === 'admin') {
    persistActiveVenueBooking(null);
    await loadAdminData(op);
  } else if (live.profile.role === 'customer') {
    await withTimeout(loadMyOrders(), 8000).catch(() => {});
  }
  if (op !== activeAuthOp) return;
  hydrateLocalDb();
}

async function refreshOrderData(storeId = null) {
  await loadNotifications();
  if (!live.profile) return;
  if (live.profile.role === 'owner') {
    const target = storeId || live.profile.store?.id;
    if (target) await loadOwnerData(target);
  } else if (live.profile.role === 'admin') {
    await loadAdminData();
  } else if (live.profile.role === 'customer') {
    await loadMyOrders();
  }
  hydrateLocalDb();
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
    hydrateLocalDb();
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
  return (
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
    }
  );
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
  hydrateLocalDb();
  notifyState();
  return getLivePaymentInfo(storeId);
}

export async function liveMarkNotificationRead(notificationId) {
  if (!live.profile) throw new Error('Silakan masuk terlebih dahulu.');
  if (!notificationId) throw new Error('Notifikasi tidak valid.');
  await live.api.markNotificationRead(notificationId);
  live.notifications = live.notifications.map((n) =>
    n.id === notificationId && n.user_id === live.profile.id ? { ...n, sudah_dibaca: true } : n
  );
  hydrateLocalDb();
  notifyState();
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
  hydrateLocalDb();
  notifyState();
}

export function getLiveOwnerProducts(storeId) {
  return live.ownerProductsByStore.get(storeId) || [];
}

export function getLiveExpenses(storeId) {
  return live.expensesByStore.get(storeId) || [];
}

export function getLiveReport(storeId, options = {}) {
  return live.reportsByKey.get(reportCacheKey(storeId, options)) || emptyReport();
}

function emptySimulationTracking() {
  return {
    settings: { alerts_enabled: false, deviation_threshold_pct: 20 },
    scenarios: [],
    priceHistory: [],
    alerts: [],
  };
}

export function getLiveSimulationTracking(storeId) {
  return live.simulationTrackingByStore.get(storeId) || emptySimulationTracking();
}

export async function liveLoadSimulationTracking(storeId) {
  const [settingsRes, scenariosRes, pricesRes, alertsRes] = await Promise.all([
    live.supabase.from('simulation_alert_settings').select('*').eq('store_id', storeId).maybeSingle(),
    live.supabase.from('simulation_scenarios').select('*').eq('store_id', storeId).order('created_at', { ascending: false }).limit(20),
    live.supabase.from('simulation_price_history')
      .select('*, products(nama), simulation_scenarios(nama)')
      .eq('store_id', storeId).order('created_at', { ascending: false }).limit(100),
    live.supabase.from('simulation_alert_events')
      .select('*, simulation_scenarios(nama)')
      .eq('store_id', storeId).order('created_at', { ascending: false }).limit(30),
  ]);
  for (const result of [settingsRes, scenariosRes, pricesRes, alertsRes]) {
    if (result.error) throw result.error;
  }

  const tracking = {
    settings: settingsRes.data || emptySimulationTracking().settings,
    scenarios: scenariosRes.data || [],
    priceHistory: (pricesRes.data || []).map((row) => ({
      ...row,
      product_name: row.product_name || row.products?.nama || 'Menu dihapus',
      scenario_name: row.simulation_scenarios?.nama || null,
    })),
    alerts: (alertsRes.data || []).map((row) => ({
      ...row,
      scenario_name: row.simulation_scenarios?.nama || null,
    })),
  };
  live.simulationTrackingByStore.set(storeId, tracking);
  return tracking;
}

export async function liveFetchProductAvgVolume(storeId, productId) {
  if (!live.enabled || !live.api?.getProductAvgVolume) return null;
  const key = `${storeId}:${productId}`;
  try {
    const avg = await live.api.getProductAvgVolume(storeId, productId);
    const value = Number(avg);
    const average = Number.isFinite(value) && value > 0 ? value : 0;
    live.productAvgVolByKey.set(key, {
      value: average,
      source: average > 0 ? 'rpc' : 'no-sales',
    });
    return average;
  } catch (err) {
    console.warn('[live] gagal mengambil rata-rata volume 30 hari via RPC', err);
    return null;
  }
}

export function getLiveProductAvgVolume(storeId, productId) {
  const key = `${storeId}:${productId}`;
  const cached = live.productAvgVolByKey.get(key);
  if (cached) return cached;

  const cutoff = Date.now() - 30 * 24 * 3600 * 1000;
  const orders = live.storeOrdersByStore.get(storeId) || [];
  let qty = 0;
  for (const order of orders) {
    if (order.status_pesanan !== 'completed' || order.status_bayar !== 'paid') continue;
    if (new Date(order.created_at).getTime() < cutoff) continue;
    for (const item of order.items || []) {
      if (item.product_id === productId) qty += Number(item.qty) || 0;
    }
  }
  if (qty > 0) return { value: qty / 30, source: 'orders-cache' };
  return { value: 15, source: 'default-estimate' };
}

export function getLiveAdminStores() {
  return live.adminStores;
}

export function getLiveAdminProfiles() {
  return live.adminProfiles;
}

export function getLiveAdminReviews() {
  return live.adminReviews;
}

export function getLivePaymentTimeoutMinutes() {
  return live.paymentTimeoutMinutes;
}

export async function liveEnsureReport(storeId, options = {}) {
  const report = await loadReport(storeId, options, true);
  hydrateLocalDb();
  return report;
}

export async function liveSaveSimulationScenario(storeId, { name, scope, baseline }) {
  const { data, error } = await live.supabase.rpc('save_simulation_scenario', {
    p_store_id: storeId,
    p_nama: name,
    p_cakupan: scope,
    p_baseline: baseline,
  });
  if (error) throw error;
  await liveLoadSimulationTracking(storeId);
  return data;
}

export async function liveSetSimulationAlertSettings(storeId, { enabled, thresholdPct }) {
  const { data, error } = await live.supabase.rpc('set_simulation_alert_settings', {
    p_store_id: storeId,
    p_enabled: Boolean(enabled),
    p_threshold_pct: Number(thresholdPct),
  });
  if (error) throw error;
  await liveLoadSimulationTracking(storeId);
  return data;
}

export async function liveApplySimulationPriceChanges(storeId, changes, scenarioId = null) {
  const { data, error } = await live.supabase.rpc('apply_simulation_price_changes', {
    p_store_id: storeId,
    p_changes: changes.map((change) => ({
      product_id: change.productId,
      new_price: change.newPrice,
      new_hpp: change.newHpp,
    })),
    p_scenario_id: scenarioId,
  });
  if (error) throw error;
  await Promise.all([loadOwnerProducts(storeId), liveLoadSimulationTracking(storeId)]);
  hydrateLocalDb();
  notifyState();
  return data;
}

export async function liveSetStorePin(storeId, pin) {
  await live.api.setStorePin(storeId, pin);
}

export async function liveVerifyStorePin(storeId, pin) {
  const ok = await live.api.verifyStorePin(storeId, pin);
  const state = getState();
  if (ok) {
    state.session.posUnlockedStoreId = storeId;
    persistSession();
  }
  return Boolean(ok);
}

export async function liveLockPosWithOwnerPassword(password) {
  if (!live.profile || live.profile.role !== 'owner') {
    throw new Error('Sesi pemilik tidak valid.');
  }
  const email = live.api.waToInternalEmail(live.profile.no_wa);
  const { error } = await live.supabase.auth.signInWithPassword({ email, password });
  if (error) throw new Error('Kata sandi pemilik salah.');

  const state = getState();
  state.session.posUnlockedStoreId = null;
  persistSession();
  return true;
}

export async function liveSaveProduct(storeId, product) {
  const payload = { ...product };
  if (isDataUrl(payload.foto_url)) {
    payload.foto_url = await uploadStoreImage(storeId, 'products', payload.foto_url, 'menu');
  }
  const saved = await live.api.saveProductWithCost(storeId, payload, payload.hpp);
  await loadOwnerProducts(storeId);
  hydrateLocalDb();
  notifyState();
  return getLiveOwnerProducts(storeId).find((p) => p.id === saved.id) || { ...saved, hpp: product.hpp };
}

export async function liveCreatePosOrder(input) {
  const storeId = input.storeId;
  const tables = live.tablesByStore.get(storeId) || [];
  const table = input.tableNomor
    ? tables.find((t) => Number(t.nomor) === Number(input.tableNomor))
    : null;

  const items = (input.items || []).map((item) => ({
    product_id: item.productId,
    qty: Number(item.qty) || 0,
  }));

  const result = await live.api.createPosOrder({
    storeId,
    items,
    modeLayanan: input.modeLayanan,
    metodeBayar: input.metodeBayar,
    uangDiterima:
      input.uangDiterima === '' || input.uangDiterima === null || input.uangDiterima === undefined
        ? null
        : Number(input.uangDiterima),
    tableId: table?.id || null,
    namaPelanggan: input.namaPelanggan,
    catatan: input.catatan || null,
  });

  await loadOwnerData(storeId);
  hydrateLocalDb();
  notifyState();

  const products = getLiveOwnerProducts(storeId);
  const orderItems = (input.items || []).map((item) => {
    const prod = products.find((p) => p.id === item.productId);
    return {
      product_id: item.productId,
      nama_snapshot: item.nama || prod?.nama || 'Menu',
      harga_snapshot: Number(item.harga ?? prod?.harga ?? 0),
      hpp_snapshot: Number(prod?.hpp ?? 0),
      qty: Number(item.qty) || 0,
    };
  });

  return {
    id: result.order_id,
    kode: result.kode,
    store_id: storeId,
    sumber: 'pos',
    mode_layanan: input.modeLayanan,
    nama_pelanggan: input.namaPelanggan,
    status_pesanan: 'completed',
    status_bayar: 'paid',
    total: Number(result.total) || 0,
    created_at: new Date().toISOString(),
    items: orderItems,
    payment: {
      metode: input.metodeBayar,
      nominal: Number(result.total) || 0,
      uang_diterima: result.uang_diterima === null ? null : Number(result.uang_diterima),
      kembalian: result.kembalian === null ? null : Number(result.kembalian),
      status: 'paid',
      paid_at: new Date().toISOString(),
    },
    nomor_antrean: null,
    table_nomor: input.tableNomor || null,
    quick_messages: [],
  };
}

export async function liveCreateExpense(storeId, { nama, nominal, tanggal }) {
  const created = await live.api.createExpense(storeId, { nama, nominal, tanggal });
  await loadOwnerExpenses(storeId);
  await Promise.all(
    ['today', '7d', '30d'].map((period) => loadReport(storeId, { period, source: 'all' }, true))
  );
  hydrateLocalDb();
  notifyState();
  return created;
}

export async function liveAdminVerifyStore(storeId, decision, alasan = '') {
  const store = await live.api.adminVerifyStore(storeId, decision, alasan);
  await Promise.all([loadAdminData(), loadMarketplaceData()]);
  hydrateLocalDb();
  notifyState();
  return store;
}

export async function liveAdminToggleReview(reviewId) {
  const review = await live.api.adminToggleReview(reviewId);
  await Promise.all([loadAdminData(), refreshLiveStoreById(review.store_id)]);
  hydrateLocalDb();
  notifyState();
  return review;
}

export async function liveAdminSaveVenue(venueInput) {
  const venue = await live.api.adminSaveVenue(venueInput);
  await Promise.all([loadMarketplaceData(), loadAdminData()]);
  hydrateLocalDb();
  notifyState();
  return venue;
}

export async function liveRunExpiry() {
  const count = await maybeExpirePayments(true);
  hydrateLocalDb();
  return count;
}

export async function liveRegisterPushToken(token, platform = 'web') {
  return live.api.registerPushToken(token, platform);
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
