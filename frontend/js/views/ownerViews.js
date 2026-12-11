/**
 * views/ownerViews.js — Merchant / UMKM Experience:
 * 4.2 Profil Toko (/owner/setup)
 * 4.9 Ringkasan (/owner/dashboard)
 * 4.10 Produk & Stok (/owner/products)
 * 4.11 Pesanan Masuk (/owner/orders)
 * 4.12 Pengaturan Toko (/owner/settings)
 * 4.13 Laporan (/owner/reports)
 * 4.14 Simulasi Bisnis (/owner/simulation)
 */

import { ICONS } from '../icons.js';
import { getState } from '../state.js';
import {
  fetchNotifications,
  fetchOwnerProducts,
  fetchStoreOrders,
  fetchVenues,
  getCurrentProfile,
  getProduct30DayAvgVolume,
  getStorePaymentInfo,
  getStoreReport,
  getStoreTablesForStore,
} from '../apiAdapter.js';
import {
  CATEGORY_LABELS,
  ORDER_STATUS_LABELS,
  PAYMENT_METHOD_LABELS,
  PAYMENT_STATUS_LABELS,
  SERVICE_MODE_LABELS,
  buildWhatsAppLink,
  escapeHtml,
  formatDateTimeId,
  formatRupiah,
  formatTimeOnly,
  slugify,
  todayDateStr,
} from '../utils.js';
import {
  renderAssetLogo,
  renderCollectibleStoreCard,
  renderHourlyChart,
  renderMerchantMobileDock,
  renderOnlineVsPosChart,
  renderPublicShell,
  renderSensitivityChart,
} from './components.js';

export const setupDraft = {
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
};

export const productFormDraft = {
  id: null,
  nama: '',
  kategori: 'Menu Utama',
  harga: '',
  hpp: '',
  stok: '',
  ambang_stok: 5,
  foto_url: '',
  aktif: true,
};

export const settingsDraft = {
  storeId: null,
  logo_url: undefined,
  foto_url: undefined,
  qris_url: undefined,
};

export const reportFilterDraft = {
  period: '7d',
  source: 'all',
  customStart: todayDateStr(),
  customEnd: todayDateStr(),
};

export const simulationDraft = {
  storeId: null,
  productId: null,
  newPrice: 17000,
  newHpp: 9000,
  volumePerDay: 50,
  fixedCostMonthly: 3000000,
};

function requireOwnerStore() {
  const profile = getCurrentProfile();
  if (!profile) {
    return {
      errorHtml: renderPublicShell(
        '/owner/dashboard',
        `<div class="container page-section">
          <div class="paper-panel stack-md" style="max-width:540px;margin:auto;text-align:center;padding:34px;">
            <h1 class="font-display" style="font-size:1.45rem;color:var(--cobalt-deep);">Dashboard Pemilik UMKM</h1>
            <p class="text-muted">Masuk sebagai Pemilik UMKM untuk mengelola toko, menu, pesanan masuk, POS, dan laporan.</p>
            <div class="row-wrap" style="justify-content:center;">
              <a href="#/login?redirect=/owner/dashboard" class="btn btn-primary">Masuk Pemilik</a>
              <button type="button" class="btn btn-paper" data-action="demo-login" data-role="owner" data-redirect="/owner/dashboard">Masuk Akun Demo (Budi)</button>
            </div>
          </div>
        </div>`
      ),
    };
  }
  if (profile.role !== 'owner') {
    return {
      errorHtml: renderPublicShell(
        '/owner/dashboard',
        `<div class="container page-section">
          <div class="paper-panel stack-sm" style="max-width:540px;margin:auto;">
            <h2>Akses khusus Pemilik UMKM</h2>
            <p class="text-muted">Akun saat ini berstatus <strong>${escapeHtml(profile.role)}</strong>.</p>
            <div class="row-wrap">
              <a href="#/kedai" class="btn btn-primary">Kembali ke Marketplace</a>
              <button type="button" class="btn btn-outline" data-action="demo-login" data-role="owner" data-redirect="/owner/dashboard">Beralih ke Pemilik Demo</button>
            </div>
          </div>
        </div>`
      ),
    };
  }
  return { profile, store: profile.store };
}

function renderMerchantShell(activePath, title, bodyHtml) {
  const { profile, store, errorHtml } = requireOwnerStore();
  if (errorHtml) return errorHtml;
  if (!store) {
    return renderOwnerSetupPage();
  }

  const state = getState();
  const orders = fetchStoreOrders(store.id);
  const newOrderCount = orders.filter((o) => o.status_pesanan === 'placed').length;
  const unreadNotifs = fetchNotifications().filter((n) => !n.sudah_dibaca).length;

  let statusBanner = '';
  if (store.mode_toko === 'public' && store.status_verifikasi === 'pending') {
    statusBanner = `
      <div class="notice-banner is-warn">
        <div>
          <strong>Toko Public sedang menunggu persetujuan admin.</strong>
          Toko belum tampil di marketplace sampai admin menyetujui, namun kamu sudah dapat menyiapkan menu dan memakai Mode Kasir.
        </div>
      </div>
    `;
  } else if (store.mode_toko === 'public' && store.status_verifikasi === 'rejected') {
    statusBanner = `
      <div class="notice-banner is-err">
        <div>
          <strong>Pendaftaran toko ditolak admin:</strong> ${escapeHtml(store.alasan_tolak || 'Periksa kelengkapan profil')}.
          <a href="#/owner/settings" class="text-cobalt" style="font-weight:700;margin-left:6px;">Perbarui Pengaturan Toko &rarr;</a>
        </div>
      </div>
    `;
  }

  const navItems = [
    { href: '#/owner/dashboard', path: '/owner/dashboard', label: 'Ringkasan', icon: ICONS.home },
    { href: '#/owner/products', path: '/owner/products', label: 'Produk & Stok', icon: ICONS.box },
    {
      href: '#/owner/orders',
      path: '/owner/orders',
      label: 'Pesanan masuk',
      icon: ICONS.receipt,
      badge: newOrderCount > 0 ? newOrderCount : null,
    },
    { href: '#/owner/reports', path: '/owner/reports', label: 'Laporan', icon: ICONS.chart },
    { href: '#/owner/simulation', path: '/owner/simulation', label: 'Simulasi bisnis', icon: ICONS.sliders },
    { href: '#/owner/settings', path: '/owner/settings', label: 'Pengaturan toko', icon: ICONS.settings },
  ];

  return `
    <div class="merchant-shell">
      <aside class="merchant-sidebar ${state.mobileMenuOpen ? 'is-open' : ''}">
        <div class="stack-lg">
          <div class="row-between">
            <a href="#/" class="brand-link" style="color:#FFFFFF;">
              <span class="brand-mark" style="background:var(--cobalt);">${ICONS.brand}</span>
              <span>FINDINEER</span>
            </a>
            ${
              state.mobileMenuOpen
                ? `<button type="button" class="btn btn-sm btn-outline" data-action="toggle-mobile-sidebar">Tutup</button>`
                : ''
            }
          </div>

          <div style="background:rgba(255,255,255,0.08);padding:10px 12px;border-radius:12px;">
            <div style="font-weight:800;font-size:0.9rem;color:#FFFFFF;">${escapeHtml(store.nama)}</div>
            <div style="font-size:0.75rem;color:#FCE8B2;margin-top:2px;">
              ${store.mode_toko === 'public' ? 'Public Store' : 'Private POS'} &bull; ${escapeHtml(store.area)}
            </div>
          </div>

          <nav class="merchant-nav" aria-label="Menu pemilik toko">
            ${navItems
              .map(
                (it) => `
              <a href="${it.href}" class="merchant-nav-link ${activePath === it.path ? 'is-active' : ''}">
                <span class="row-wrap" style="gap:9px;">${it.icon}<span>${it.label}</span></span>
                ${it.badge ? `<span class="badge badge-warn">${it.badge}</span>` : ''}
              </a>
            `
              )
              .join('')}
          </nav>
        </div>

        <div class="stack-sm">
          <button type="button" class="btn btn-ok btn-block" data-action="open-pos-pin-modal">
            <div style="text-align:center;">
              <div style="font-weight:800;">Buka Mode Kasir</div>
              <div style="font-size:0.72rem;opacity:0.85;">butuh PIN pemilik</div>
            </div>
          </button>
          <a href="#/kedai" class="merchant-nav-link" style="justify-content:center;font-size:0.8rem;">Lihat Marketplace &rarr;</a>
        </div>
      </aside>

      <div class="merchant-main">
        <header class="merchant-topbar">
          <div class="row-wrap">
            <button type="button" class="btn btn-sm btn-outline mobile-only-btn" data-action="toggle-mobile-sidebar" aria-label="Menu navigasi">
              ${ICONS.menu}
            </button>
            <h1 class="font-display" style="font-size:1.3rem;color:var(--cobalt-deep);">${escapeHtml(title)}</h1>
          </div>

          <div class="row-wrap">
            ${
              store.mode_toko === 'public' && store.status_verifikasi === 'approved'
                ? `<button type="button" class="btn btn-sm btn-paper" data-action="share-store" data-store-id="${escapeHtml(store.id)}">${ICONS.share} Bagikan</button>`
                : ''
            }
            <button type="button" class="btn btn-sm btn-outline" data-action="open-notifications">
              ${ICONS.bell} ${unreadNotifs > 0 ? `<span class="badge badge-warn">${unreadNotifs}</span>` : ''}
            </button>
            <button type="button" class="btn btn-sm btn-outline" data-action="open-account-menu">
              ${ICONS.user} <span>${escapeHtml(profile.nama.split(' ')[0])}</span>
            </button>
          </div>
        </header>

        <main class="merchant-content">
          ${statusBanner}
          ${bodyHtml}
        </main>
      </div>
      ${renderMerchantMobileDock(activePath, { isPublic: store.mode_toko === 'public', pendingCount: newOrderCount })}
    </div>
  `;
}

// ==========================================================================
// 4.2 PROFIL TOKO (SETELAH DAFTAR PEMILIK) (/owner/setup)
// ==========================================================================
export function renderOwnerSetupPage() {
  const { profile, store, errorHtml } = requireOwnerStore();
  if (errorHtml) return errorHtml;

  if (store && !setupDraft.nama) {
    return renderMerchantShell('/owner/dashboard', 'Ringkasan Toko', renderDashboardBody(store));
  }

  const venues = fetchVenues();
  const previewStore = {
    nama: setupDraft.nama || 'Warung Kuliner Kamu',
    slug: slugify(setupDraft.nama || 'warung-kuliner-kamu'),
    kategori: setupDraft.kategori || 'makanan_berat',
    deskripsi: setupDraft.deskripsi || 'Deskripsi singkat menu unggulan dan jam buka kedaimu tampil di kartu ini.',
    area: setupDraft.area || 'Kecamatan',
    logo_url: setupDraft.logo_url,
    foto_url: setupDraft.foto_url,
    rating_avg: 5,
    rating_count: 0,
    metode_aktif: { dine_in: true, take_away: true, pre_order: false },
    jam_buka: { '0': { open: '09:00', close: '21:00', closed: false }, '1': { open: '09:00', close: '21:00', closed: false }, '2': { open: '09:00', close: '21:00', closed: false }, '3': { open: '09:00', close: '21:00', closed: false }, '4': { open: '09:00', close: '21:00', closed: false }, '5': { open: '09:00', close: '21:00', closed: false }, '6': { open: '09:00', close: '21:00', closed: false } },
    isOpenNow: true,
  };

  const html = `
    <div class="container page-section stack-lg">
      <div>
        <span class="badge badge-cobalt">Langkah 2 dari 2</span>
        <h1 class="font-display" style="font-size:1.6rem;color:var(--cobalt-deep);margin-top:6px;">Lengkapi Profil Toko UMKM</h1>
        <p class="text-muted">Halo ${escapeHtml(profile.nama)}, isi identitas, alamat, link Google Maps, dan logo toko. QRIS &amp; rekening bisa diatur nanti di Pengaturan Toko.</p>
      </div>

      <div class="settings-split">
        <form id="owner-setup-form" class="paper-panel stack-md">
          <div class="row-wrap">
            <div class="field" style="flex:1;min-width:200px;">
              <label class="field-label" for="setup-nama">Nama toko</label>
              <input id="setup-nama" name="nama" class="input" placeholder="Warung Ayam Geprek Pesisir" value="${escapeHtml(setupDraft.nama)}" data-action="setup-field" required />
            </div>
            <div class="field" style="min-width:190px;">
              <label class="field-label" for="setup-kat">Kategori</label>
              <select id="setup-kat" name="kategori" class="select" data-action="setup-field">
                <option value="makanan_berat" ${setupDraft.kategori === 'makanan_berat' ? 'selected' : ''}>Makanan berat</option>
                <option value="kopi_minuman" ${setupDraft.kategori === 'kopi_minuman' ? 'selected' : ''}>Kopi &amp; minuman</option>
                <option value="jajanan_kue" ${setupDraft.kategori === 'jajanan_kue' ? 'selected' : ''}>Jajanan &amp; kue</option>
              </select>
            </div>
          </div>

          <div class="field">
            <label class="field-label" for="setup-desc">
              <span>Deskripsi toko (maks. 300 karakter)</span>
              <span class="field-hint">${setupDraft.deskripsi.length}/300</span>
            </label>
            <textarea id="setup-desc" name="deskripsi" maxlength="300" class="textarea" placeholder="Ayam geprek sambal korek segar setiap hari..." data-action="setup-field" required>${escapeHtml(setupDraft.deskripsi)}</textarea>
          </div>

          <div class="row-wrap">
            <div class="field" style="flex:1.3;min-width:210px;">
              <label class="field-label" for="setup-alamat">Alamat lengkap</label>
              <input id="setup-alamat" name="alamat" class="input" placeholder="Jl. Pesisir No. 12, Kec. Cipatujah" value="${escapeHtml(setupDraft.alamat)}" data-action="setup-field" required />
            </div>
            <div class="field" style="flex:0.7;min-width:150px;">
              <label class="field-label" for="setup-area">Area / Kecamatan</label>
              <input id="setup-area" name="area" class="input" placeholder="Cipatujah" value="${escapeHtml(setupDraft.area)}" data-action="setup-field" required />
            </div>
          </div>

          <div class="field">
            <label class="field-label" for="setup-maps">Link Google Maps (wajib HTTPS)</label>
            <input id="setup-maps" name="maps_url" type="url" class="input" placeholder="https://maps.app.goo.gl/xxxxx" value="${escapeHtml(setupDraft.maps_url)}" data-action="setup-field" required />
            <span class="field-hint">Hanya domain google.com/maps atau maps.app.goo.gl.</span>
          </div>

          <div class="row-wrap" style="align-items:stretch;">
            <div class="field" style="flex:1;min-width:180px;">
              <span class="field-label">Logo toko (wajib)</span>
              <label class="paper-well" style="text-align:center;cursor:pointer;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:6px;min-height:110px;">
                ${setupDraft.logo_url ? `<img src="${escapeHtml(setupDraft.logo_url)}" alt="Preview logo" style="width:60px;height:60px;object-fit:cover;border-radius:10px;"/>` : ICONS.upload}
                <span style="font-size:0.82rem;font-weight:700;color:var(--cobalt);">${setupDraft.logo_url ? 'Ganti Logo' : '+ Unggah Logo (JPG/PNG)'}</span>
                <input type="file" accept="image/jpeg,image/png,image/webp" class="sr-only" data-action="setup-upload-logo" />
              </label>
            </div>
            <div class="field" style="flex:1.4;min-width:200px;">
              <span class="field-label">Foto banner toko (opsional)</span>
              <label class="paper-well" style="text-align:center;cursor:pointer;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:6px;min-height:110px;">
                ${setupDraft.foto_url ? `<img src="${escapeHtml(setupDraft.foto_url)}" alt="Preview banner" style="height:64px;width:100%;object-fit:cover;border-radius:8px;"/>` : ICONS.imageSlot}
                <span style="font-size:0.82rem;font-weight:700;color:var(--cobalt);">${setupDraft.foto_url ? 'Ganti Banner' : '+ Unggah Foto Banner'}</span>
                <input type="file" accept="image/jpeg,image/png,image/webp" class="sr-only" data-action="setup-upload-banner" />
              </label>
            </div>
          </div>

          <div class="row-wrap">
            <div class="field" style="flex:1;min-width:190px;">
              <label class="field-label" for="setup-mode">Mode toko</label>
              <select id="setup-mode" name="mode_toko" class="select" data-action="setup-field">
                <option value="public" ${setupDraft.mode_toko === 'public' ? 'selected' : ''}>Public Store (Tampil di marketplace, butuh ACC admin)</option>
                <option value="private" ${setupDraft.mode_toko === 'private' ? 'selected' : ''}>Private POS (Langsung aktif tanpa verifikasi)</option>
              </select>
            </div>
            <div class="field" style="flex:1;min-width:190px;">
              <label class="field-label" for="setup-venue">Lokasi Foodcourt (opsional)</label>
              <select id="setup-venue" name="venue_id" class="select" data-action="setup-field">
                <option value="">Berdiri sendiri (Bukan di foodcourt)</option>
                ${venues.map((v) => `<option value="${escapeHtml(v.id)}" ${setupDraft.venue_id === v.id ? 'selected' : ''}>${escapeHtml(v.nama)}</option>`).join('')}
              </select>
            </div>
          </div>

          ${
            setupDraft.venue_id
              ? `<div class="notice-banner is-cobalt">Pengaturan nomor meja hanya tersedia untuk kedai di luar foodcourt.</div>`
              : `
                <div class="paper-well stack-sm">
                  <label class="checkbox-row">
                    <input type="checkbox" name="pakai_nomor_meja" data-action="setup-field" ${setupDraft.pakai_nomor_meja ? 'checked' : ''} />
                    <span><strong>Pakai nomor meja</strong> (opsional — jika tidak, pelanggan cukup mengisi nama)</span>
                  </label>
                  ${
                    setupDraft.pakai_nomor_meja
                      ? `
                        <div class="row-wrap">
                          <div class="field" style="flex:1;min-width:150px;">
                            <label class="field-label" for="setup-tbl-cnt">Jumlah meja</label>
                            <input id="setup-tbl-cnt" name="table_count" type="number" min="1" max="40" class="input" value="${Number(setupDraft.table_count) || 8}" data-action="setup-field" required />
                          </div>
                          <div class="field" style="flex:1;min-width:150px;">
                            <label class="field-label" for="setup-tbl-dur">Lama pemakaian (menit)</label>
                            <input id="setup-tbl-dur" name="durasi_meja_menit" type="number" min="15" max="240" class="input" value="${Number(setupDraft.durasi_meja_menit) || 90}" data-action="setup-field" required />
                          </div>
                        </div>
                      `
                      : ''
                  }
                </div>
              `
          }

          <button type="submit" class="btn btn-lg btn-primary btn-block">
            ${setupDraft.mode_toko === 'private' ? 'Simpan & Aktifkan Private POS' : 'Simpan & Kirim ke Admin'}
          </button>
        </form>

        <aside class="paper-panel stack-md sticky-aside">
          <h2 class="font-display" style="font-size:1.15rem;color:var(--cobalt-deep);">Pratinjau Kartu Toko</h2>
          ${renderCollectibleStoreCard(previewStore)}
          <p class="text-muted" style="font-size:0.82rem;">
            Link toko: <span class="mono-code">/store/${escapeHtml(previewStore.slug)}</span><br/>
            Link Maps digunakan untuk tombol "Petunjuk arah" di halaman toko.
          </p>
        </aside>
      </div>
    </div>
  `;

  return renderPublicShell('/owner/setup', html);
}

// ==========================================================================
// 4.9 RINGKASAN DASHBOARD (/owner/dashboard)
// ==========================================================================
function renderDashboardBody(store) {
  const period = reportFilterDraft.period === 'custom' ? '7d' : reportFilterDraft.period;
  const rep = getStoreReport(store.id, { period });
  const orders = fetchStoreOrders(store.id);
  const products = fetchOwnerProducts(store.id);

  const newOrders = orders.filter((o) => o.status_pesanan === 'placed');
  const waitingPayment = orders.filter((o) => o.status_bayar === 'waiting_confirmation');
  const recent5 = [...orders].sort((a, b) => new Date(b.created_at) - new Date(a.created_at)).slice(0, 5);
  const lowStock = products.filter((p) => p.aktif && p.stok <= (p.ambang_stok ?? 5));
  const missingHppCount = products.filter((p) => p.hpp === null || p.hpp === undefined || p.hpp === '').length;
  const marginPct = rep.omzet > 0 ? ((rep.labaKotor / rep.omzet) * 100).toFixed(1).replace('.', ',') : '0';

  return `
    <div class="row-between">
      <div class="chip-row">
        <button type="button" class="chip ${period === 'today' ? 'is-active' : ''}" data-action="dash-period" data-period="today">Hari ini</button>
        <button type="button" class="chip ${period === '7d' ? 'is-active' : ''}" data-action="dash-period" data-period="7d">7 hari</button>
        <button type="button" class="chip ${period === '30d' ? 'is-active' : ''}" data-action="dash-period" data-period="30d">30 hari</button>
      </div>
      <span class="text-soft" style="font-size:0.8rem;">Angka dihitung dari transaksi Selesai &amp; Lunas (Online + Kasir)</span>
    </div>

    <div class="kpi-grid-4">
      <div class="kpi-card is-yellow">
        <span class="text-muted" style="font-size:0.8rem;font-weight:700;">Omzet</span>
        <span class="kpi-value">${formatRupiah(rep.omzet)}</span>
        <span class="text-ok" style="font-size:0.78rem;font-weight:700;">Online + Kasir</span>
      </div>
      <div class="kpi-card is-sky">
        <span class="text-muted" style="font-size:0.8rem;font-weight:700;">Transaksi</span>
        <span class="kpi-value">${rep.transaksi}</span>
        <span class="text-soft" style="font-size:0.78rem;">Selesai &amp; Lunas</span>
      </div>
      <div class="kpi-card is-mint">
        <span class="text-muted" style="font-size:0.8rem;font-weight:700;">Laba kotor</span>
        <span class="kpi-value">${formatRupiah(rep.labaKotor)}</span>
        <span class="text-cobalt" style="font-size:0.78rem;font-weight:700;">Margin ${marginPct}%</span>
      </div>
      <div class="kpi-card is-alert">
        <span class="text-muted" style="font-size:0.8rem;font-weight:700;">Pesanan baru</span>
        <span class="kpi-value" style="color:var(--err-ink);">${newOrders.length}</span>
        <span class="text-err" style="font-size:0.78rem;font-weight:700;">${waitingPayment.length} menunggu konfirmasi bayar</span>
      </div>
    </div>

    <div class="merchant-2col">
      <section class="paper-panel stack-sm">
        <div class="row-between">
          <h2 style="font-size:1.05rem;">Penjualan 7 hari terakhir (Online vs Kasir)</h2>
          <div class="row-wrap" style="font-size:0.78rem;font-weight:700;">
            <span style="color:var(--brand-red);">&#9632; Online</span>
            <span style="color:var(--pop-yellow);">&#9632; Kasir</span>
          </div>
        </div>
        ${renderOnlineVsPosChart(rep.dailySeries, { stacked: false })}
      </section>

      <section class="paper-panel stack-sm">
        <div class="row-between">
          <h2 style="font-size:1.05rem;">Pesanan terbaru</h2>
          <a href="#/owner/orders" class="text-cobalt" style="font-size:0.82rem;font-weight:700;">Buka papan &rarr;</a>
        </div>
        <div class="stack-sm">
          ${recent5
            .map(
              (o) => `
            <a href="#/owner/orders" class="paper-well row-between" style="padding:10px 12px;">
              <div>
                <strong class="mono-code">${escapeHtml(o.kode)}</strong>
                <div class="text-soft" style="font-size:0.76rem;">
                  ${SERVICE_MODE_LABELS[o.mode_layanan] || o.mode_layanan}${o.table_nomor ? ` · Meja ${o.table_nomor}` : ''} ${o.nomor_antrean ? `· A-${String(o.nomor_antrean).padStart(2, '0')}` : ''}
                </div>
              </div>
              <span class="badge ${o.status_pesanan === 'completed' ? 'badge-ok' : o.status_pesanan === 'placed' ? 'badge-warn' : 'badge-cobalt'}">
                ${escapeHtml(ORDER_STATUS_LABELS[o.status_pesanan])}
              </span>
            </a>
          `
            )
            .join('')}
        </div>
      </section>
    </div>

    <div class="merchant-2col">
      <section class="paper-panel stack-sm">
        <h2 style="font-size:1.05rem;">Produk terlaris</h2>
        ${
          rep.topProducts.length > 0
            ? `<div class="stack-sm">
                ${rep.topProducts
                  .slice(0, 5)
                  .map((p) => {
                    const maxQ = rep.topProducts[0].qty || 1;
                    const pct = Math.max(8, Math.round((p.qty / maxQ) * 100));
                    return `
                      <div class="row-between" style="gap:10px;">
                        <span style="min-width:150px;font-size:0.86rem;font-weight:600;">${escapeHtml(p.nama)}</span>
                        <div style="flex:1;height:12px;background:var(--paper-well);border-radius:99px;overflow:hidden;">
                          <div style="width:${pct}%;height:100%;background:var(--cobalt);border-radius:99px;"></div>
                        </div>
                        <strong style="min-width:34px;text-align:right;font-size:0.86rem;">${p.qty}</strong>
                      </div>
                    `;
                  })
                  .join('')}
              </div>`
            : `<p class="text-muted" style="font-size:0.86rem;">Belum ada data produk terjual.</p>`
        }
      </section>

      <section class="paper-panel stack-sm">
        <div class="row-between">
          <h2 style="font-size:1.05rem;">Stok menipis</h2>
          <a href="#/owner/products" class="text-cobalt" style="font-size:0.82rem;font-weight:700;">Lihat semua &rarr;</a>
        </div>
        ${
          lowStock.length > 0
            ? `<div class="stack-sm">
                ${lowStock
                  .map(
                    (p) => `
                  <div class="row-between" style="padding:8px 10px;background:var(--warn-bg);border-radius:8px;">
                    <span style="font-weight:700;font-size:0.88rem;">${escapeHtml(p.nama)}</span>
                    <span class="badge ${p.stok === 0 ? 'badge-err' : 'badge-warn'}">${p.stok === 0 ? 'Habis' : `Sisa ${p.stok}`}</span>
                  </div>
                `
                  )
                  .join('')}
              </div>`
            : `<p class="text-ok" style="font-size:0.86rem;">Semua stok menu masih aman.</p>`
        }
        ${missingHppCount > 0 ? `<div class="text-err" style="font-size:0.8rem;font-weight:700;">HPP belum diisi: ${missingHppCount} produk</div>` : ''}
      </section>
    </div>
  `;
}

export function renderOwnerDashboard() {
  const { store, errorHtml } = requireOwnerStore();
  if (errorHtml) return errorHtml;
  if (!store) return renderOwnerSetupPage();
  return renderMerchantShell('/owner/dashboard', 'Ringkasan toko', renderDashboardBody(store));
}

// ==========================================================================
// 4.10 PRODUK & STOK (/owner/products)
// ==========================================================================
export function renderOwnerProducts() {
  const { store, errorHtml } = requireOwnerStore();
  if (errorHtml) return errorHtml;
  if (!store) return renderOwnerSetupPage();

  const state = getState();
  const f = state.ownerFilter;
  const allProducts = fetchOwnerProducts(store.id);
  const filtered = allProducts.filter((p) => {
    const matchSearch = !f.productSearch || p.nama.toLowerCase().includes(f.productSearch.toLowerCase());
    const matchLow = f.productFilter !== 'low' || p.stok <= (p.ambang_stok ?? 5);
    return matchSearch && matchLow;
  });

  const body = `
    <div class="products-split">
      <div class="stack-md">
        <div class="paper-panel row-wrap">
          <div class="search-bar-wrap">
            ${ICONS.search}
            <input type="search" class="input search-bar-input" placeholder="Cari menu..." value="${escapeHtml(f.productSearch)}" data-action="owner-prod-search" />
          </div>
          <button type="button" class="chip ${f.productFilter === 'all' ? 'is-active' : ''}" data-action="owner-prod-filter" data-val="all">Semua (${allProducts.length})</button>
          <button type="button" class="chip ${f.productFilter === 'low' ? 'is-active' : ''}" data-action="owner-prod-filter" data-val="low">Stok tipis</button>
          <button type="button" class="btn btn-sm btn-primary" data-action="owner-prod-new">+ Tambah</button>
        </div>

        <div class="data-table-wrap">
          <table class="data-table">
            <thead>
              <tr>
                <th>Produk</th>
                <th>Harga</th>
                <th>HPP</th>
                <th>Stok</th>
                <th>Tampil</th>
              </tr>
            </thead>
            <tbody>
              ${filtered
                .map((p) => {
                  const isLow = p.stok <= (p.ambang_stok ?? 5);
                  const isSel = productFormDraft.id === p.id;
                  return `
                    <tr class="${isLow ? 'is-low-stock' : ''} ${isSel ? 'is-selected-row' : ''}" style="cursor:pointer;" data-action="owner-prod-select" data-product-id="${escapeHtml(p.id)}">
                      <td>
                        <div class="row-wrap" style="gap:10px;">
                          <div style="width:40px;height:40px;border-radius:8px;background:var(--paper-well);border:1px solid var(--border-line);overflow:hidden;display:grid;place-items:center;flex-shrink:0;">
                            ${p.foto_url ? `<img src="${escapeHtml(p.foto_url)}" alt="${escapeHtml(p.nama)}" style="width:100%;height:100%;object-fit:cover;"/>` : ICONS.imageSlot}
                          </div>
                          <div>
                            <strong>${escapeHtml(p.nama)}</strong>
                            <div class="text-soft" style="font-size:0.75rem;">${escapeHtml(p.kategori)}</div>
                          </div>
                        </div>
                      </td>
                      <td><strong>${formatRupiah(p.harga)}</strong></td>
                      <td class="text-cobalt"><strong>${p.hpp != null ? formatRupiah(p.hpp) : '-'}</strong></td>
                      <td>
                        <strong>${p.stok}</strong>
                        ${isLow ? `<span class="badge ${p.stok === 0 ? 'badge-err' : 'badge-warn'}" style="margin-left:4px;">${p.stok === 0 ? 'Habis' : 'Tipis'}</span>` : ''}
                      </td>
                      <td onclick="event.stopPropagation()">
                        <label class="switch">
                          <input type="checkbox" ${p.aktif ? 'checked' : ''} data-action="owner-prod-toggle" data-product-id="${escapeHtml(p.id)}" />
                          <span class="switch-slider"></span>
                        </label>
                      </td>
                    </tr>
                  `;
                })
                .join('')}
            </tbody>
          </table>
        </div>
      </div>

      <!-- Right Form -->
      <form id="owner-product-form" class="paper-panel sticky-aside stack-md">
        <div class="row-between">
          <h2 class="font-display" style="font-size:1.15rem;color:var(--cobalt-deep);">${productFormDraft.id ? 'Ubah produk' : 'Tambah produk baru'}</h2>
          ${productFormDraft.id ? `<button type="button" class="btn btn-sm btn-outline" data-action="owner-prod-new">Reset</button>` : ''}
        </div>

        <div class="field">
          <label class="field-label" for="pf-nama">Nama produk</label>
          <input id="pf-nama" name="nama" class="input" value="${escapeHtml(productFormDraft.nama)}" placeholder="Ayam geprek sambal matah" required />
        </div>
        <div class="field">
          <label class="field-label" for="pf-kat">Kategori menu</label>
          <input id="pf-kat" name="kategori" class="input" value="${escapeHtml(productFormDraft.kategori)}" placeholder="Ayam / Minuman / Pelengkap" required />
        </div>
        <div class="row-wrap">
          <div class="field" style="flex:1;">
            <label class="field-label" for="pf-harga">Harga jual (Rp)</label>
            <input id="pf-harga" name="harga" type="number" min="500" class="input" value="${escapeHtml(productFormDraft.harga)}" required />
          </div>
          <div class="field" style="flex:1;">
            <label class="field-label" for="pf-hpp">HPP / modal (Rp)</label>
            <input id="pf-hpp" name="hpp" type="number" min="0" class="input" value="${escapeHtml(productFormDraft.hpp)}" required />
          </div>
        </div>
        <div class="row-wrap">
          <div class="field" style="flex:1;">
            <label class="field-label" for="pf-stok">Stok</label>
            <input id="pf-stok" name="stok" type="number" min="0" class="input" value="${escapeHtml(productFormDraft.stok)}" required />
          </div>
          <div class="field" style="flex:1;">
            <label class="field-label" for="pf-ambang">Ambang tipis</label>
            <input id="pf-ambang" name="ambang_stok" type="number" min="0" class="input" value="${escapeHtml(productFormDraft.ambang_stok)}" />
          </div>
        </div>

        <div class="field">
          <span class="field-label">Foto produk (JPG/PNG, maks. 2 MB)</span>
          <label class="paper-well" style="text-align:center;cursor:pointer;display:flex;flex-direction:column;align-items:center;gap:6px;">
            ${productFormDraft.foto_url ? `<img src="${escapeHtml(productFormDraft.foto_url)}" alt="Foto menu" style="height:80px;border-radius:8px;object-fit:cover;"/>` : ICONS.upload}
            <span style="font-size:0.82rem;font-weight:700;color:var(--cobalt);">${productFormDraft.foto_url ? 'Ganti foto menu' : 'Pilih foto menu'}</span>
            <input type="file" accept="image/jpeg,image/png,image/webp" class="sr-only" data-action="owner-prod-upload" />
          </label>
        </div>

        <label class="checkbox-row">
          <input type="checkbox" name="aktif" ${productFormDraft.aktif ? 'checked' : ''} />
          <span>Tampilkan di halaman toko dan POS</span>
        </label>

        <button type="submit" class="btn btn-primary btn-block">Simpan produk</button>
        <p class="text-soft" style="font-size:0.76rem;text-align:center;">
          Menu yang pernah dipesan hanya dapat dinonaktifkan (saklar Tampil) agar riwayat dan laporan laba tetap utuh.
        </p>
      </form>
    </div>
  `;

  return renderMerchantShell('/owner/products', 'Produk & Stok', body);
}

// ==========================================================================
// 4.11 PESANAN MASUK (/owner/orders)
// ==========================================================================
export function renderOwnerOrders() {
  const { store, errorHtml } = requireOwnerStore();
  if (errorHtml) return errorHtml;
  if (!store) return renderOwnerSetupPage();

  const state = getState();
  const f = state.ownerFilter;
  const allOrders = fetchStoreOrders(store.id).filter((o) => {
    const matchSource = f.orderSource === 'all' || o.sumber === f.orderSource;
    const matchMode = f.orderMode === 'all' || o.mode_layanan === f.orderMode;
    return matchSource && matchMode;
  });

  const cols = [
    { key: 'placed', label: 'Baru', cls: 'col-placed' },
    { key: 'confirmed', label: 'Dikonfirmasi', cls: 'col-confirmed' },
    { key: 'preparing', label: 'Diproses', cls: 'col-preparing' },
    { key: 'ready', label: 'Siap diambil', cls: 'col-ready' },
  ];

  const finishedList = allOrders.filter((o) => ['completed', 'rejected', 'cancelled'].includes(o.status_pesanan)).slice(0, 8);
  const newCount = allOrders.filter((o) => o.status_pesanan === 'placed').length;

  const renderKanbanCard = (ord) => {
    const payStatus = ord.status_bayar;
    const payMethod = ord.payment?.metode || 'tunai';
    const isDigital = ['qris', 'transfer'].includes(payMethod);
    const mustPayBeforeProcess = isDigital && payStatus !== 'paid';

    const serviceInfo =
      ord.mode_layanan === 'dine_in'
        ? ord.table_nomor
          ? `Dine-in · Meja ${ord.table_nomor}`
          : `Dine-in · a.n. ${ord.nama_pelanggan}`
        : `${SERVICE_MODE_LABELS[ord.mode_layanan] || ord.mode_layanan}${ord.waktu_ambil ? ` · ${formatTimeOnly(ord.waktu_ambil)}` : ''}`;

    const waUrl = ord.no_wa_pelanggan
      ? buildWhatsAppLink(ord.no_wa_pelanggan, `Halo ${ord.nama_pelanggan}, terkait pesanan #${ord.kode} di ${store.nama}: `)
      : null;

    let statusActions = '';
    if (ord.status_pesanan === 'placed') {
      statusActions = `
        <div class="row-wrap" style="gap:6px;">
          <button type="button" class="btn btn-sm btn-danger-outline" style="flex:1;" data-action="owner-reject-order" data-order-id="${escapeHtml(ord.id)}">Tolak</button>
          <button type="button" class="btn btn-sm btn-primary" style="flex:1;" data-action="owner-advance-order" data-order-id="${escapeHtml(ord.id)}" data-next="confirmed">Terima</button>
        </div>
      `;
    } else if (ord.status_pesanan === 'confirmed') {
      statusActions = `
        <button type="button" class="btn btn-sm btn-primary btn-block" ${mustPayBeforeProcess ? 'disabled' : ''} data-action="owner-advance-order" data-order-id="${escapeHtml(ord.id)}" data-next="preparing">
          ${mustPayBeforeProcess ? 'Mulai proses (bayar dulu)' : 'Mulai proses'}
        </button>
      `;
    } else if (ord.status_pesanan === 'preparing') {
      statusActions = `
        <button type="button" class="btn btn-sm btn-primary btn-block" data-action="owner-advance-order" data-order-id="${escapeHtml(ord.id)}" data-next="ready">Siap diambil</button>
      `;
    } else if (ord.status_pesanan === 'ready') {
      statusActions = `
        <button type="button" class="btn btn-sm btn-primary btn-block" data-action="owner-advance-order" data-order-id="${escapeHtml(ord.id)}" data-next="completed">Selesai</button>
      `;
    }

    return `
      <article class="kanban-order-card">
        <div class="row-between">
          <strong class="mono-code" style="font-size:1rem;color:var(--cobalt-deep);">#${escapeHtml(ord.kode)}</strong>
          <span class="badge badge-muted">${ord.sumber === 'pos' ? 'Kasir' : 'Online'}</span>
        </div>
        <div class="row-between" style="font-size:0.78rem;">
          <span class="text-muted">${escapeHtml(serviceInfo)}</span>
          ${ord.nomor_antrean ? `<strong class="text-cobalt">A-${String(ord.nomor_antrean).padStart(2, '0')}</strong>` : ''}
        </div>
        <div style="font-size:0.84rem;">
          ${ord.items.map((it) => `<div>${it.qty}&times; ${escapeHtml(it.nama_snapshot)}</div>`).join('')}
          ${ord.catatan ? `<div class="text-warn" style="font-size:0.76rem;margin-top:3px;">Catatan: "${escapeHtml(ord.catatan)}"</div>` : ''}
          <div style="margin-top:4px;"><strong>${formatRupiah(ord.total)}</strong></div>
        </div>

        <div>
          <span class="badge ${payStatus === 'paid' ? 'badge-ok' : payStatus === 'failed' ? 'badge-err' : 'badge-warn'}">
            ${escapeHtml(PAYMENT_METHOD_LABELS[payMethod] || payMethod)} &bull; ${escapeHtml(PAYMENT_STATUS_LABELS[payStatus] || payStatus)}
          </span>
        </div>

        ${
          isDigital && payStatus !== 'paid' && ord.payment?.bukti_url
            ? `
              <div class="row-wrap" style="gap:6px;">
                <button type="button" class="btn btn-sm btn-outline" style="flex:1;" data-action="owner-view-proof" data-order-id="${escapeHtml(ord.id)}">Lihat bukti</button>
                <button type="button" class="btn btn-sm btn-ok" style="flex:1;" data-action="owner-confirm-payment" data-order-id="${escapeHtml(ord.id)}">Konfirmasi lunas</button>
              </div>
            `
            : !isDigital && payStatus !== 'paid'
            ? `<button type="button" class="btn btn-sm btn-ok btn-block" data-action="owner-confirm-payment" data-order-id="${escapeHtml(ord.id)}">Tandai lunas (Tunai)</button>`
            : ''
        }

        <div class="row-wrap" style="gap:6px;">
          ${waUrl ? `<a href="${escapeHtml(waUrl)}" target="_blank" rel="noopener noreferrer" class="btn btn-sm btn-outline" style="flex:1;">${ICONS.whatsapp} WhatsApp</a>` : ''}
          <button type="button" class="btn btn-sm btn-outline" style="flex:1;" data-action="owner-quick-msg" data-order-id="${escapeHtml(ord.id)}">Pesan cepat</button>
        </div>

        ${statusActions}
      </article>
    `;
  };

  const activeMobileCol = f.mobileKanbanCol || 'placed';
  const body = `
    <div class="paper-panel row-between">
      <div class="row-wrap" style="gap:12px;">
        <div class="chip-row">
          <span class="text-muted" style="font-size:0.8rem;font-weight:700;">Sumber:</span>
          <button type="button" class="chip ${f.orderSource === 'all' ? 'is-active' : ''}" data-action="owner-ord-source" data-val="all">Semua</button>
          <button type="button" class="chip ${f.orderSource === 'online' ? 'is-active' : ''}" data-action="owner-ord-source" data-val="online">Online</button>
          <button type="button" class="chip ${f.orderSource === 'pos' ? 'is-active' : ''}" data-action="owner-ord-source" data-val="pos">Kasir</button>
        </div>
        <div class="chip-row">
          <span class="text-muted" style="font-size:0.8rem;font-weight:700;">Mode:</span>
          <button type="button" class="chip ${f.orderMode === 'all' ? 'is-active' : ''}" data-action="owner-ord-mode" data-val="all">Semua</button>
          <button type="button" class="chip ${f.orderMode === 'dine_in' ? 'is-active' : ''}" data-action="owner-ord-mode" data-val="dine_in">Dine-in</button>
          <button type="button" class="chip ${f.orderMode === 'take_away' ? 'is-active' : ''}" data-action="owner-ord-mode" data-val="take_away">Take away</button>
          <button type="button" class="chip ${f.orderMode === 'pre_order' ? 'is-active' : ''}" data-action="owner-ord-mode" data-val="pre_order">Pre-order</button>
        </div>
      </div>

      <div class="row-wrap">
        <span class="badge badge-warn">${newCount} pesanan baru</span>
        <button type="button" class="btn btn-sm btn-paper" data-action="owner-quick-msg" data-order-id="">Kirim ke semua aktif</button>
        <button type="button" class="btn btn-sm btn-outline" data-action="toggle-sound">${state.soundEnabled ? 'Bunyi: Aktif' : 'Bunyi: Mati'}</button>
      </div>
    </div>

    <div class="kanban-mobile-tabs" role="tablist" aria-label="Kolom status pesanan">
      ${cols
        .map((c) => {
          const count = allOrders.filter((o) => o.status_pesanan === c.key).length;
          return `
            <button type="button" class="kanban-mobile-tab ${c.key === activeMobileCol ? 'is-active' : ''}" data-action="owner-mobile-kanban-col" data-col="${c.key}">
              <span>${c.label === 'Siap diambil' ? 'Siap' : c.label === 'Dikonfirmasi' ? 'Konfirm' : c.label}</span>
              <strong class="mono-code">${count}</strong>
            </button>
          `;
        })
        .join('')}
    </div>

    <div class="kanban-board">
      ${cols
        .map((c) => {
          const colOrders = allOrders.filter((o) => o.status_pesanan === c.key);
          return `
            <section class="kanban-col ${c.key === activeMobileCol ? 'is-mobile-active' : ''}">
              <div class="kanban-col-head ${c.cls}">
                <span>${c.label} (${colOrders.length})</span>
              </div>
              <div class="kanban-col-body">
                ${colOrders.length > 0 ? colOrders.map(renderKanbanCard).join('') : `<p class="text-soft" style="font-size:0.8rem;text-align:center;padding:18px 8px;">Kosong</p>`}
              </div>
            </section>
          `;
        })
        .join('')}
    </div>

    <section class="paper-panel stack-sm">
      <h2 style="font-size:1rem;">Riwayat terbaru selesai / ditolak</h2>
      <div class="data-table-wrap">
        <table class="data-table">
          <thead><tr><th>Kode</th><th>Sumber</th><th>Layanan</th><th>Total</th><th>Status</th><th>Bayar</th></tr></thead>
          <tbody>
            ${finishedList
              .map(
                (o) => `
              <tr>
                <td><strong class="mono-code">#${escapeHtml(o.kode)}</strong></td>
                <td>${o.sumber === 'pos' ? 'Kasir' : 'Online'}</td>
                <td>${escapeHtml(SERVICE_MODE_LABELS[o.mode_layanan] || o.mode_layanan)}</td>
                <td><strong>${formatRupiah(o.total)}</strong></td>
                <td><span class="badge ${o.status_pesanan === 'completed' ? 'badge-ok' : 'badge-err'}">${escapeHtml(ORDER_STATUS_LABELS[o.status_pesanan])}</span></td>
                <td><span class="badge ${o.status_bayar === 'paid' ? 'badge-ok' : 'badge-muted'}">${escapeHtml(PAYMENT_STATUS_LABELS[o.status_bayar])}</span></td>
              </tr>
            `
              )
              .join('')}
          </tbody>
        </table>
      </div>
    </section>
  `;

  return renderMerchantShell('/owner/orders', 'Pesanan masuk', body);
}

// ==========================================================================
// 4.12 PENGATURAN TOKO (/owner/settings)
// ==========================================================================
export function renderOwnerSettings() {
  const { store, errorHtml } = requireOwnerStore();
  if (errorHtml) return errorHtml;
  if (!store) return renderOwnerSetupPage();

  if (settingsDraft.storeId !== store.id) {
    settingsDraft.storeId = store.id;
    settingsDraft.logo_url = store.logo_url;
    settingsDraft.foto_url = store.foto_url;
    const pInfo = getStorePaymentInfo(store.id);
    settingsDraft.qris_url = pInfo?.qris_url || '';
  }

  const venues = fetchVenues();
  const paymentInfo = getStorePaymentInfo(store.id) || {};
  const tables = getStoreTablesForStore(store);
  const sampleMon = store.jam_buka?.['1'] || { open: '09:00', close: '21:00', closed: false };

  const body = `
    <form id="owner-settings-form" class="stack-lg">
      <div class="settings-split">
        <div class="paper-panel stack-md">
          <h2 style="font-size:1.1rem;">Profil &amp; Lokasi Toko</h2>
          <div class="field">
            <label class="field-label" for="set-nama">
              <span>Nama toko</span>
              <span class="mono-code text-cobalt" style="font-size:0.76rem;">/store/${escapeHtml(store.slug)}</span>
            </label>
            <input id="set-nama" name="nama" class="input" value="${escapeHtml(store.nama)}" required />
          </div>
          <div class="row-wrap">
            <div class="field" style="flex:1;">
              <label class="field-label" for="set-kat">Kategori</label>
              <select id="set-kat" name="kategori" class="select">
                <option value="makanan_berat" ${store.kategori === 'makanan_berat' ? 'selected' : ''}>Makanan berat</option>
                <option value="kopi_minuman" ${store.kategori === 'kopi_minuman' ? 'selected' : ''}>Kopi &amp; minuman</option>
                <option value="jajanan_kue" ${store.kategori === 'jajanan_kue' ? 'selected' : ''}>Jajanan &amp; kue</option>
              </select>
            </div>
            <div class="field" style="flex:1;">
              <label class="field-label" for="set-mode">Mode toko</label>
              <select id="set-mode" name="mode_toko" class="select">
                <option value="public" ${store.mode_toko === 'public' ? 'selected' : ''}>Public Store</option>
                <option value="private" ${store.mode_toko === 'private' ? 'selected' : ''}>Private POS</option>
              </select>
            </div>
          </div>

          <div class="field">
            <label class="field-label" for="set-desc">Deskripsi (maks. 300 karakter)</label>
            <textarea id="set-desc" name="deskripsi" maxlength="300" class="textarea" required>${escapeHtml(store.deskripsi)}</textarea>
          </div>

          <div class="row-wrap">
            <div class="field" style="flex:1.3;">
              <label class="field-label" for="set-alamat">Alamat</label>
              <input id="set-alamat" name="alamat" class="input" value="${escapeHtml(store.alamat)}" required />
            </div>
            <div class="field" style="flex:0.7;">
              <label class="field-label" for="set-area">Nama area</label>
              <input id="set-area" name="area" class="input" value="${escapeHtml(store.area)}" required />
            </div>
          </div>

          <div class="field">
            <label class="field-label" for="set-maps">Link Google Maps (HTTPS)</label>
            <input id="set-maps" name="maps_url" type="url" class="input" value="${escapeHtml(store.maps_url)}" required />
          </div>

          <div class="row-wrap">
            <label class="paper-well" style="flex:1;text-align:center;cursor:pointer;">
              ${settingsDraft.logo_url ? `<img src="${escapeHtml(settingsDraft.logo_url)}" alt="Logo" style="width:48px;height:48px;margin:auto;border-radius:8px;object-fit:cover;"/>` : `<div style="font-weight:700;">Logo Toko</div>`}
              <span class="text-cobalt" style="font-size:0.78rem;font-weight:700;display:block;margin-top:4px;">Unggah Logo</span>
              <input type="file" accept="image/jpeg,image/png,image/webp" class="sr-only" data-action="settings-upload" data-field="logo_url" />
            </label>
            <label class="paper-well" style="flex:1.4;text-align:center;cursor:pointer;">
              ${settingsDraft.foto_url ? `<img src="${escapeHtml(settingsDraft.foto_url)}" alt="Banner" style="height:48px;margin:auto;border-radius:8px;object-fit:cover;"/>` : `<div style="font-weight:700;">Foto Banner (opsional)</div>`}
              <span class="text-cobalt" style="font-size:0.78rem;font-weight:700;display:block;margin-top:4px;">Unggah Foto Toko</span>
              <input type="file" accept="image/jpeg,image/png,image/webp" class="sr-only" data-action="settings-upload" data-field="foto_url" />
            </label>
          </div>

          <div class="field">
            <label class="field-label" for="set-venue">Lokasi Foodcourt (opsional)</label>
            <select id="set-venue" name="venue_id" class="select">
              <option value="">Berdiri sendiri (bukan foodcourt)</option>
              ${venues.map((v) => `<option value="${escapeHtml(v.id)}" ${store.venue_id === v.id ? 'selected' : ''}>${escapeHtml(v.nama)}</option>`).join('')}
            </select>
          </div>

          <div class="field">
            <span class="field-label">Metode pesanan aktif</span>
            <div class="row-wrap">
              <label class="checkbox-row"><input type="checkbox" name="mode_take_away" ${store.metode_aktif?.take_away ? 'checked' : ''}/> Take away</label>
              <label class="checkbox-row"><input type="checkbox" name="mode_dine_in" ${store.metode_aktif?.dine_in ? 'checked' : ''}/> Dine-in</label>
              <label class="checkbox-row"><input type="checkbox" name="mode_pre_order" ${store.metode_aktif?.pre_order ? 'checked' : ''}/> Pre-order</label>
            </div>
          </div>

          <div class="row-wrap">
            <div class="field" style="flex:1;">
              <label class="field-label" for="set-open">Jam buka harian</label>
              <input id="set-open" name="jam_buka_open" type="time" class="input" value="${escapeHtml(sampleMon.open || '09:00')}" />
            </div>
            <div class="field" style="flex:1;">
              <label class="field-label" for="set-close">Jam tutup harian</label>
              <input id="set-close" name="jam_buka_close" type="time" class="input" value="${escapeHtml(sampleMon.close || '21:00')}" />
            </div>
          </div>
        </div>

        <div class="stack-md">
          <div class="paper-panel stack-md">
            <h2 style="font-size:1.1rem;">Metode Pembayaran</h2>
            <p class="text-muted" style="font-size:0.82rem;">Hanya metode yang diaktifkan yang tampil di Checkout &amp; POS.</p>

            <div class="paper-well row-between">
              <div>
                <strong>Tunai di kasir</strong>
                <div class="text-soft" style="font-size:0.76rem;">Aktif secara default</div>
              </div>
              <label class="switch"><input type="checkbox" name="pay_tunai" ${store.metode_bayar_aktif?.tunai !== false ? 'checked' : ''} /><span class="switch-slider"></span></label>
            </div>

            <div class="paper-well stack-sm">
              <div class="row-between">
                <strong>QRIS Toko</strong>
                <label class="switch"><input type="checkbox" name="pay_qris" ${store.metode_bayar_aktif?.qris ? 'checked' : ''} /><span class="switch-slider"></span></label>
              </div>
              <div class="row-wrap">
                ${settingsDraft.qris_url ? `<img src="${escapeHtml(settingsDraft.qris_url)}" alt="QRIS" style="width:64px;height:64px;border-radius:8px;background:#fff;padding:4px;"/>` : ''}
                <label class="btn btn-sm btn-outline" style="cursor:pointer;">
                  ${ICONS.upload} Unggah Gambar QRIS
                  <input type="file" accept="image/jpeg,image/png,image/webp" class="sr-only" data-action="settings-upload" data-field="qris_url" />
                </label>
              </div>
              <input name="nama_merchant" class="input" placeholder="Nama merchant QRIS" value="${escapeHtml(paymentInfo.nama_merchant || store.nama)}" />
            </div>

            <div class="paper-well stack-sm">
              <div class="row-between">
                <strong>Transfer Bank</strong>
                <label class="switch"><input type="checkbox" name="pay_transfer" ${store.metode_bayar_aktif?.transfer ? 'checked' : ''} /><span class="switch-slider"></span></label>
              </div>
              <input name="bank" class="input" placeholder="Nama Bank (mis. Bank BCA)" value="${escapeHtml(paymentInfo.bank || '')}" />
              <div class="row-wrap">
                <input name="no_rekening" class="input" style="flex:1;" placeholder="Nomor rekening" value="${escapeHtml(paymentInfo.no_rekening || '')}" />
                <input name="atas_nama" class="input" style="flex:1;" placeholder="Atas nama" value="${escapeHtml(paymentInfo.atas_nama || '')}" />
              </div>
            </div>
          </div>

          <div class="paper-panel stack-md">
            <h2 style="font-size:1.1rem;">Meja &amp; PIN Mode Kasir</h2>
            ${
              store.venue_id
                ? `<div class="notice-banner is-cobalt">Kedai berada di foodcourt. Pengaturan nomor meja hanya tersedia untuk kedai di luar foodcourt.</div>`
                : `
                  <label class="checkbox-row">
                    <input type="checkbox" name="pakai_nomor_meja" data-action="settings-toggle-table" ${store.pakai_nomor_meja ? 'checked' : ''} />
                    <span><strong>Pakai nomor meja</strong> (jika mati, pelanggan cukup mengisi nama)</span>
                  </label>
                  <div class="row-wrap">
                    <div class="field" style="flex:1;">
                      <label class="field-label" for="set-tbl-cnt">Jumlah meja</label>
                      <input id="set-tbl-cnt" name="table_count" type="number" min="1" max="40" class="input" value="${tables.length || 8}" ${store.pakai_nomor_meja ? '' : 'disabled'} />
                    </div>
                    <div class="field" style="flex:1;">
                      <label class="field-label" for="set-tbl-dur">Lama pemakaian (menit)</label>
                      <input id="set-tbl-dur" name="durasi_meja_menit" type="number" min="15" max="240" class="input" value="${store.durasi_meja_menit || 90}" ${store.pakai_nomor_meja ? '' : 'disabled'} />
                    </div>
                  </div>
                `
            }

            <div class="field">
              <label class="field-label" for="set-pin">PIN Mode Kasir (4–6 angka)</label>
              <input id="set-pin" name="pin" type="password" pattern="[0-9]{4,6}" maxlength="6" class="input" placeholder="Kosongkan jika tidak mengubah PIN" />
              <span class="field-hint">PIN demo bawaan: <code>1234</code></span>
            </div>
          </div>

          ${
            store.mode_toko === 'public' && store.status_verifikasi === 'approved'
              ? `
                <div class="paper-panel stack-sm">
                  <h2 style="font-size:1.05rem;">Bagikan Toko</h2>
                  <p class="text-muted" style="font-size:0.82rem;">Salin link toko atau unduh QR code siap cetak untuk meja kasir.</p>
                  <button type="button" class="btn btn-paper btn-block" data-action="share-store" data-store-id="${escapeHtml(store.id)}">${ICONS.qr} Buka Link &amp; QR Code Toko</button>
                </div>
              `
              : ''
          }
        </div>
      </div>

      <button type="submit" class="btn btn-lg btn-primary btn-block">Simpan perubahan pengaturan toko</button>
    </form>
  `;

  return renderMerchantShell('/owner/settings', 'Pengaturan toko', body);
}

// ==========================================================================
// 4.13 LAPORAN PENJUALAN & LABA (/owner/reports)
// ==========================================================================
export function renderOwnerReports() {
  const { store, errorHtml } = requireOwnerStore();
  if (errorHtml) return errorHtml;
  if (!store) return renderOwnerSetupPage();

  const rep = getStoreReport(store.id, reportFilterDraft);

  const body = `
    <div class="paper-panel row-between">
      <div class="chip-row">
        <button type="button" class="chip ${reportFilterDraft.period === 'today' ? 'is-active' : ''}" data-action="rep-period" data-val="today">Hari ini</button>
        <button type="button" class="chip ${reportFilterDraft.period === '7d' ? 'is-active' : ''}" data-action="rep-period" data-val="7d">7 hari</button>
        <button type="button" class="chip ${reportFilterDraft.period === '30d' ? 'is-active' : ''}" data-action="rep-period" data-val="30d">30 hari</button>
        <button type="button" class="chip ${reportFilterDraft.period === 'custom' ? 'is-active' : ''}" data-action="rep-period" data-val="custom">Kustom</button>
        ${
          reportFilterDraft.period === 'custom'
            ? `<input type="date" class="input" style="width:auto;" value="${escapeHtml(reportFilterDraft.customStart)}" data-action="rep-date-start" />
               <input type="date" class="input" style="width:auto;" value="${escapeHtml(reportFilterDraft.customEnd)}" data-action="rep-date-end" />`
            : ''
        }
      </div>

      <div class="chip-row">
        <span class="text-muted" style="font-size:0.8rem;font-weight:700;">Sumber:</span>
        <button type="button" class="chip ${reportFilterDraft.source === 'all' ? 'is-active' : ''}" data-action="rep-source" data-val="all">Semua</button>
        <button type="button" class="chip ${reportFilterDraft.source === 'online' ? 'is-active' : ''}" data-action="rep-source" data-val="online">Online</button>
        <button type="button" class="chip ${reportFilterDraft.source === 'pos' ? 'is-active' : ''}" data-action="rep-source" data-val="pos">Kasir</button>
      </div>
    </div>

    <div class="kpi-grid-5">
      <div class="kpi-card is-yellow"><span class="text-muted" style="font-size:0.78rem;">Omzet</span><span class="kpi-value" style="font-size:1.3rem;">${formatRupiah(rep.omzet)}</span></div>
      <div class="kpi-card"><span class="text-muted" style="font-size:0.78rem;">HPP</span><span class="kpi-value" style="font-size:1.3rem;color:var(--ink-muted);">${formatRupiah(rep.hpp)}</span></div>
      <div class="kpi-card is-mint"><span class="text-muted" style="font-size:0.78rem;">Laba kotor</span><span class="kpi-value" style="font-size:1.3rem;color:var(--ok-ink);">${formatRupiah(rep.labaKotor)}</span></div>
      <div class="kpi-card is-sky"><span class="text-muted" style="font-size:0.78rem;">Biaya ops. (prorata)</span><span class="kpi-value" style="font-size:1.3rem;color:var(--ink-muted);">${formatRupiah(rep.biayaOps)}</span></div>
      <div class="kpi-card is-red"><span class="text-muted" style="font-size:0.78rem;">Est. laba bersih</span><span class="kpi-value" style="font-size:1.3rem;color:${rep.estLabaBersih >= 0 ? 'var(--brand-red)' : 'var(--err-ink)'};">${formatRupiah(rep.estLabaBersih)}</span></div>
    </div>

    <div class="merchant-2col">
      <section class="paper-panel stack-sm">
        <div class="row-between">
          <h2 style="font-size:1.05rem;">Omzet per hari (Online vs Kasir)</h2>
          <div class="row-wrap" style="font-size:0.76rem;font-weight:700;">
            <span style="color:var(--cobalt);">&#9632; Online</span>
            <span style="color:var(--navy-rail);">&#9632; Kasir</span>
          </div>
        </div>
        ${renderOnlineVsPosChart(rep.dailySeries, { stacked: true })}
      </section>

      <section class="paper-panel stack-sm">
        <h2 style="font-size:1.05rem;">Jam ramai transaksi</h2>
        ${renderHourlyChart(rep.hourlyBuckets)}
      </section>
    </div>

    <div class="merchant-2col">
      <section class="paper-panel stack-sm">
        <h2 style="font-size:1.05rem;">Produk terlaris</h2>
        <div class="data-table-wrap">
          <table class="data-table">
            <thead><tr><th>Produk</th><th>Terjual</th><th>Omzet</th><th>Margin</th></tr></thead>
            <tbody>
              ${
                rep.topProducts.length > 0
                  ? rep.topProducts
                      .map(
                        (p) => `
                    <tr>
                      <td><strong>${escapeHtml(p.nama)}</strong></td>
                      <td>${p.qty}</td>
                      <td>${formatRupiah(p.omzet)}</td>
                      <td><strong class="text-cobalt">${p.marginPct}%</strong></td>
                    </tr>
                  `
                      )
                      .join('')
                  : `<tr><td colspan="4" class="text-muted">Belum ada transaksi selesai &amp; lunas.</td></tr>`
              }
            </tbody>
          </table>
        </div>
      </section>

      <section class="paper-panel stack-md">
        <div class="row-between">
          <h2 style="font-size:1.05rem;">Biaya operasional (bulan ini)</h2>
          <strong>Total: ${formatRupiah(rep.totalMonthlyExpenses)}</strong>
        </div>

        <div class="stack-sm">
          ${rep.expenses
            .map(
              (e) => `
            <div class="row-between" style="padding-bottom:6px;border-bottom:1px solid var(--border-line);font-size:0.88rem;">
              <span>${escapeHtml(e.nama)} <small class="text-soft">(${escapeHtml(e.tanggal)})</small></span>
              <strong>${formatRupiah(e.nominal)}</strong>
            </div>
          `
            )
            .join('')}
        </div>

        <form id="owner-expense-form" class="paper-well stack-sm">
          <strong style="font-size:0.86rem;">+ Tambah biaya operasional</strong>
          <div class="row-wrap">
            <input name="nama" class="input" style="flex:1.2;" placeholder="Mis. Gas & listrik" required />
            <input name="nominal" type="number" min="1000" class="input" style="flex:0.8;" placeholder="Nominal Rp" required />
          </div>
          <div class="row-between">
            <input name="tanggal" type="date" class="input" style="width:auto;" value="${todayDateStr()}" />
            <button type="submit" class="btn btn-sm btn-primary">Simpan biaya</button>
          </div>
        </form>
      </section>
    </div>
  `;

  return renderMerchantShell('/owner/reports', 'Laporan penjualan', body);
}

// ==========================================================================
// 4.14 SIMULASI BISNIS (/owner/simulation)
// ==========================================================================
export function renderOwnerSimulation() {
  const { store, errorHtml } = requireOwnerStore();
  if (errorHtml) return errorHtml;
  if (!store) return renderOwnerSetupPage();

  const products = fetchOwnerProducts(store.id).filter((p) => p.aktif);
  const rep = getStoreReport(store.id, { period: '30d' });
  const defaultProduct = products[0];

  if (simulationDraft.storeId !== store.id && defaultProduct) {
    simulationDraft.storeId = store.id;
    simulationDraft.productId = defaultProduct.id;
    simulationDraft.newPrice = defaultProduct.harga + 2000;
    simulationDraft.newHpp = defaultProduct.hpp ?? Math.round(defaultProduct.harga * 0.6);
    simulationDraft.volumePerDay = getProduct30DayAvgVolume(store.id, defaultProduct.id);
    simulationDraft.fixedCostMonthly = rep.totalMonthlyExpenses || 3000000;
  }

  const selectedProd = products.find((p) => p.id === simulationDraft.productId) || defaultProduct;
  if (!selectedProd) {
    return renderMerchantShell('/owner/simulation', 'Simulasi bisnis', `<div class="paper-panel">Tambahkan minimal 1 produk aktif untuk menjalankan simulasi bisnis.</div>`);
  }

  const curPrice = selectedProd.harga;
  const curHpp = selectedProd.hpp ?? 0;
  const avgVol = getProduct30DayAvgVolume(store.id, selectedProd.id);

  const curMargin = curPrice - curHpp;
  const curDailyProfit = curMargin * avgVol;
  const dailyFixed = (Number(simulationDraft.fixedCostMonthly) || 0) / 30;
  const curBep = curMargin > 0 ? Math.ceil(dailyFixed / curMargin) : 0;

  const newPrice = Number(simulationDraft.newPrice) || 0;
  const newHpp = Number(simulationDraft.newHpp) || 0;
  const simVol = Number(simulationDraft.volumePerDay) || 0;
  const simMargin = newPrice - newHpp;
  const simDailyProfit = simMargin * simVol;
  const simBep = simMargin > 0 ? Math.ceil(dailyFixed / simMargin) : 0;
  const deltaProfit = simDailyProfit - curDailyProfit;

  const sensitivitySteps = [-2000, -1000, 0, 1000, 2000].map((offset) => {
    const p = Math.max(1000, newPrice + offset);
    return {
      price: p,
      profit: (p - newHpp) * simVol,
      isSelected: offset === 0,
    };
  });

  const body = `
    <div class="simulation-split">
      <section class="paper-panel stack-md">
        <div class="row-between">
          <h2 style="font-size:1.1rem;">Asumsi Skenario</h2>
          <button type="button" class="btn btn-sm btn-outline" data-action="sim-reset">Reset</button>
        </div>

        <div class="field">
          <label class="field-label" for="sim-prod">Produk</label>
          <select id="sim-prod" class="select" data-action="sim-product">
            ${products.map((p) => `<option value="${escapeHtml(p.id)}" ${p.id === selectedProd.id ? 'selected' : ''}>${escapeHtml(p.nama)}</option>`).join('')}
          </select>
        </div>

        <div class="row-wrap">
          <div class="field" style="flex:1;">
            <span class="field-label">Harga sekarang</span>
            <input class="input" value="${formatRupiah(curPrice)}" disabled />
          </div>
          <div class="field" style="flex:1;">
            <label class="field-label" for="sim-new-price">Harga baru (Rp)</label>
            <input id="sim-new-price" type="number" step="500" class="input" value="${simulationDraft.newPrice}" data-action="sim-input" data-field="newPrice" />
          </div>
        </div>

        <div class="field">
          <label class="field-label" for="sim-hpp">HPP per porsi (Rp)</label>
          <input id="sim-hpp" type="number" step="500" class="input" value="${simulationDraft.newHpp}" data-action="sim-input" data-field="newHpp" />
        </div>

        <div class="field">
          <label class="field-label" for="sim-vol">
            <span>Volume per hari</span>
            <strong class="text-cobalt">${simVol} porsi</strong>
          </label>
          <input id="sim-vol" type="range" min="5" max="200" step="1" value="${simVol}" data-action="sim-input" data-field="volumePerDay" style="accent-color:var(--cobalt);" />
        </div>

        <div class="field">
          <label class="field-label" for="sim-fixed">Biaya tetap per bulan (Rp)</label>
          <input id="sim-fixed" type="number" step="50000" class="input" value="${simulationDraft.fixedCostMonthly}" data-action="sim-input" data-field="fixedCostMonthly" />
        </div>

        <div class="paper-well" style="font-size:0.82rem;">
          Nilai awal diambil dari data penjualan 30 hari terakhir.<br/>
          <strong>Rata-rata terjual: ${avgVol} porsi/hari</strong><br/>
          Harga &amp; HPP terakhir dari produk terpilih.
        </div>
      </section>

      <div class="stack-md">
        <section class="paper-panel">
          <div class="row-between" style="align-items:flex-start;gap:20px;">
            <div class="stack-md" style="flex:1;">
              <span class="text-muted" style="font-weight:800;">Sekarang (Data 30 Hari)</span>
              <div>
                <div class="text-soft" style="font-size:0.78rem;">Laba kotor / hari</div>
                <div class="kpi-value">${formatRupiah(curDailyProfit)}</div>
              </div>
              <div>
                <div class="text-soft" style="font-size:0.78rem;">Margin / porsi</div>
                <div class="kpi-value">${formatRupiah(curMargin)}</div>
              </div>
              <div>
                <div class="text-soft" style="font-size:0.78rem;">Titik impas / hari</div>
                <div class="kpi-value">${curBep} porsi</div>
              </div>
            </div>

            <div style="width:1px;align-self:stretch;background:var(--border-line);"></div>

            <div class="stack-md" style="flex:1;">
              <div class="row-between">
                <strong class="text-cobalt">Skenario</strong>
                <span class="badge ${deltaProfit >= 0 ? 'badge-ok' : 'badge-err'}">
                  ${deltaProfit >= 0 ? '+' : ''}${formatRupiah(deltaProfit)} / hari
                </span>
              </div>
              <div>
                <div class="text-soft" style="font-size:0.78rem;">Laba kotor / hari</div>
                <div class="kpi-value" style="color:${simDailyProfit >= 0 ? 'var(--ok-ink)' : 'var(--err-ink)'};">${formatRupiah(simDailyProfit)}</div>
              </div>
              <div>
                <div class="text-soft" style="font-size:0.78rem;">Margin / porsi</div>
                <div class="kpi-value" style="color:var(--ok-ink);">${formatRupiah(simMargin)}</div>
              </div>
              <div>
                <div class="text-soft" style="font-size:0.78rem;">Titik impas / hari</div>
                <div class="kpi-value" style="color:var(--cobalt);">${simMargin > 0 ? `${simBep} porsi` : 'Rugi'}</div>
              </div>
            </div>
          </div>
        </section>

        <section class="paper-panel stack-sm">
          <h2 style="font-size:1.05rem;">Laba harian pada beberapa harga (volume ${simVol} porsi)</h2>
          ${renderSensitivityChart(sensitivitySteps)}
        </section>

        <div class="notice-banner is-warn" style="border-style:dashed;">
          <div>
            <strong>Catatan asumsi:</strong> Ini adalah proyeksi matematis, bukan jaminan. Volume diasumsikan tetap pada simulasi grafik, padahal kenaikan harga dapat memengaruhi jumlah pembeli. Geser slider volume untuk menguji dampaknya.
            <div class="text-soft" style="font-size:0.78rem;margin-top:4px;">
              Rumus: Laba = (Harga &minus; HPP) &times; Volume &bull; Titik impas = Biaya tetap/hari &divide; Margin
            </div>
          </div>
        </div>
      </div>
    </div>
  `;

  return renderMerchantShell('/owner/simulation', 'Simulasi bisnis', body);
}
