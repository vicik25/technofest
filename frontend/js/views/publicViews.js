/**
 * views/publicViews.js — Public & Customer Views:
 * Red Video-Inspired 3-Screen Animated Hero Stage + Collectible Discovery & Menus
 */

import { ICONS, renderStars } from '../icons.js';
import { FOOD_ART, HERO_STACK_LAYERS, HERO_TAKEAWAY_BOX } from '../foodArt.js';
import { getState } from '../state.js';
import {
  BACKEND_INTEGRATION_STATUS,
  fetchMarketplaceStores,
  fetchMyOrders,
  fetchNotifications,
  fetchStoreDetail,
  fetchStoreOrders,
  fetchVenueDetail,
  fetchVenues,
  getCurrentProfile,
  getStorePaymentInfo,
} from '../apiAdapter.js';
import {
  CATEGORY_LABELS,
  PAYMENT_METHOD_LABELS,
  escapeHtml,
  formatDateTimeId,
  formatRupiah,
  getInitials,
  getTodayHoursLabel,
} from '../utils.js';
import {
  renderAssetLogo,
  renderCollectibleStoreCard,
  renderProductMenuCard,
  renderPublicShell,
  renderVenueCard,
} from './components.js';

export const heroStageState = {
  act: 0, // 0: Layer Stack, 1: Sky Combo Slide, 2: Radar Map, 3: Takeaway Box
  mobilePhoneIdx: 1, // Center phone default on mobile 393px
  paused: false,
};

export function renderHeroCenterPhoneContent(act = 0) {
  if (act === 1) {
    return {
      themeClass: 'theme-sky',
      label: 'PAKET LENGKAP',
      html: `
        <div class="combo-anim stack-sm" style="align-items:center;width:100%;">
          <div class="row-wrap" style="justify-content:center;gap:6px;">
            <div class="combo-left">${FOOD_ART.main}</div>
            <div class="combo-right">${FOOD_ART.drink}</div>
          </div>
          <div class="phone-inner-card">
            <strong style="font-size:0.78rem;">Pesan Sekaligus!</strong>
            <div class="text-muted" style="font-size:0.7rem;">Makanan berat + minuman segar dalam 1 antrean.</div>
          </div>
        </div>
      `,
    };
  }
  if (act === 2) {
    return {
      themeClass: 'theme-red',
      label: 'LOKASI & MEJA',
      html: `
        <div class="stack-sm" style="align-items:center;width:100%;">
          <div class="hero-radar-stage">
            <div class="radar-circle radar-ring-1"></div>
            <div class="radar-circle radar-ring-2"></div>
            <span class="radar-pin radar-pin-1" style="top:18px;left:18px;">Meja 4</span>
            <span class="radar-pin radar-pin-2" style="bottom:20px;right:14px;">Pujasera</span>
            <span class="radar-pin radar-pin-3" style="top:58px;left:54px;background:#59CCA3;">Maps OK</span>
          </div>
          <div style="font-size:0.74rem;font-weight:700;">Cek Meja Kosong &amp; Lokasi Kedai</div>
        </div>
      `,
    };
  }
  if (act === 3) {
    return {
      themeClass: 'theme-cream',
      label: 'SIAP AMBIL',
      html: `
        <div class="box-anim stack-sm" style="align-items:center;width:100%;">
          ${HERO_TAKEAWAY_BOX}
          <div class="phone-inner-card" style="background:var(--pop-yellow);">
            <strong style="font-size:0.78rem;">#LK-0412 &bull; Siap Diambil!</strong>
            <div style="font-size:0.7rem;">Take away, Dine-in, &amp; Pre-order terjaga rapi.</div>
          </div>
        </div>
      `,
    };
  }

  // Act 0 (Default): 5-Layer Exploded Stack -> Spring Snap Together
  return {
    themeClass: 'theme-red',
    label: 'CARA KERJA',
    html: `
      <div class="stack-anim stack-sm" style="align-items:center;width:100%;">
        <div class="hero-stack-stage">
          ${HERO_STACK_LAYERS.map((svg, idx) => `<div class="layer-${idx + 1}" style="line-height:0;">${svg}</div>`).join('')}
        </div>
        <div class="phone-inner-card" style="background:#FFF8EC;">
          <strong style="font-size:0.78rem;">Rakit Pesananmu!</strong>
          <div class="text-muted" style="font-size:0.7rem;">Pilih menu segar langsung dari dapur UMKM.</div>
        </div>
      </div>
    `,
  };
}

// ==========================================================================
// 4.3 HALAMAN AWAL (/) — Red Video-Inspired Animated Hero Stage
// ==========================================================================
export function renderLandingPage() {
  const { stores: topStores, total: totalStores } = fetchMarketplaceStores({ sortBy: 'rating', page: 1, pageSize: 3 });
  const venues = fetchVenues();

  const centerScene = renderHeroCenterPhoneContent(heroStageState.act);
  const featuredCards = topStores.map((s) => renderCollectibleStoreCard(s)).join('');
  const venueCards = venues.map((v) => renderVenueCard(v)).join('');

  const html = `
    <!-- Full-Bleed Red Animated Hero Stage (Video Reference Direction) -->
    <section class="hero-red-stage">
      <div class="container">
        <div class="hero-red-grid">
          <div class="hero-red-copy">
            <span class="badge badge-warn" style="align-self:flex-start;">CULINARY DEX &bull; UMKM KULINER</span>
            <h1 class="hero-red-title">
              Temukan <span class="hero-red-highlight">kuliner lokal</span> &amp; kelola kasir UMKM.
            </h1>
            <p class="hero-red-sub">
              Jelajahi kedai dan pujasera tanpa akun. Pesan dine-in meja bersama, take away, atau pre-order, sekaligus kasir POS, laporan laba HPP real-time, dan simulasi bisnis.
            </p>
            <div class="row-wrap">
              <a href="#/kedai" class="btn btn-lg btn-yellow">
                <span>Jelajahi Kedai</span> ${ICONS.arrowRight}
              </a>
              <a href="#/register?role=owner" class="btn btn-lg btn-outline">
                Daftarkan Toko
              </a>
            </div>
            <div class="mono-code" style="font-size:0.8rem;color:#FFE2DF;">
              ${totalStores} Kedai Public Terverifikasi &bull; ${venues.length} Foodcourt Meja Bersama &bull; Tanpa Kurir
            </div>
          </div>

          <!-- 3-Screen Synchronized Animated Mobile UI Showcase -->
          <div>
            <div class="video-tri-screens" aria-label="Animasi interaktif FINDINEER">
              <!-- Left Screen: Amber Food Explorer -->
              <div class="phone-mockup theme-amber stage-phone-left ${heroStageState.mobilePhoneIdx === 0 ? 'is-mobile-active' : ''}">
                <div class="phone-notch"></div>
                <div class="phone-topbar">
                  <span>FINDINEER</span>
                  <span>#001</span>
                </div>
                <div class="phone-body">
                  <span class="phone-sticker stage-sticker-wobble">BUKA SEKARANG!</span>
                  <div class="stage-food-float">${FOOD_ART.main}</div>
                  <div class="phone-inner-card">
                    <strong style="font-size:0.8rem;">Ayam Geprek Pesisir</strong>
                    <div class="row-between" style="margin-top:4px;font-size:0.72rem;">
                      <span>★ 4,8</span>
                      <span class="badge badge-warn" style="padding:1px 6px;font-size:0.62rem;">PRE-ORDER</span>
                    </div>
                  </div>
                </div>
              </div>

              <!-- Center Screen: 4-Act Video Choreographed Scene -->
              <div id="hero-center-phone" class="phone-mockup ${centerScene.themeClass} stage-phone-center ${heroStageState.mobilePhoneIdx === 1 ? 'is-mobile-active' : ''}">
                <div class="phone-notch"></div>
                <div class="phone-topbar">
                  <span id="hero-center-label">${centerScene.label}</span>
                  <span>LIVE</span>
                </div>
                <div id="hero-center-body" class="phone-body">
                  ${centerScene.html}
                </div>
              </div>

              <!-- Right Screen: Gamified Progress & Checkout Steps -->
              <div class="phone-mockup theme-cream stage-phone-right ${heroStageState.mobilePhoneIdx === 2 ? 'is-mobile-active' : ''}">
                <div class="phone-notch"></div>
                <div class="phone-topbar">
                  <span>ALUR PESAN</span>
                  <span>3 STEP</span>
                </div>
                <div class="phone-body" style="justify-content:center;gap:8px;">
                  <div class="level-pill-row is-purple">
                    <span>01. Pilih Kedai</span>
                    <span class="badge badge-warn" style="padding:1px 6px;font-size:0.62rem;">TANPA AKUN</span>
                  </div>
                  <div class="level-pill-row is-pink">
                    <span>02. Meja Bersama</span>
                    <span style="font-size:0.7rem;">Meja 4 ✓</span>
                  </div>
                  <div class="level-pill-row is-mint">
                    <span>03. QRIS / Tunai</span>
                    <span style="font-size:0.7rem;">Lunas ✓</span>
                  </div>
                  <div class="stage-food-float" style="transform:scale(0.82);margin-top:2px;">${FOOD_ART.snack}</div>
                </div>
              </div>
            </div>

            <!-- Interactive Act & Motion Controls -->
            <div class="hero-stage-controls">
              ${['1. Rakit Menu', '2. Paket Hemat', '3. Radar Meja', '4. Siap Ambil']
                .map(
                  (lbl, i) => `
                <button type="button" class="stage-tab-pill ${heroStageState.act === i ? 'is-active' : ''}" data-action="hero-act" data-act="${i}">
                  ${lbl}
                </button>
              `
                )
                .join('')}
              <button type="button" class="stage-tab-pill" data-action="hero-toggle-motion" id="hero-motion-btn">
                ${heroStageState.paused ? '▶ Putar' : '❚❚ Jeda'}
              </button>
            </div>
          </div>
        </div>
      </div>
    </section>

    <div class="container page-section stack-xl">
      <!-- Category Discovery Strip -->
      <div class="hero-category-band">
        <div class="hero-band-label">
          <span>KATEGORI</span>
          ${ICONS.arrowRight}
        </div>
        <div class="hero-band-items">
          <button type="button" class="hero-band-link" style="background:none;border-top:none;border-bottom:none;border-left:none;cursor:pointer;" data-action="landing-filter-cat" data-cat="makanan_berat">
            <span>Makanan Berat</span>
          </button>
          <button type="button" class="hero-band-link" style="background:none;border-top:none;border-bottom:none;border-left:none;cursor:pointer;" data-action="landing-filter-cat" data-cat="kopi_minuman">
            <span>Kopi &amp; Minuman</span>
          </button>
          <button type="button" class="hero-band-link" style="background:none;border-top:none;border-bottom:none;border-left:none;cursor:pointer;" data-action="landing-filter-cat" data-cat="jajanan_kue">
            <span>Jajanan &amp; Kue</span>
          </button>
          <a href="#/venue/foodcourt-pesisir-plaza" class="hero-band-link">
            <span>Foodcourt Bersama</span>
          </a>
        </div>
      </div>

      <!-- CH. 02: Etalase Kedai Pilihan & Foodcourt -->
      <section class="stack-lg">
        <div class="manga-chapter-head">
          <div>
            <div class="manga-chapter-kicker">
              <span class="manga-chapter-num">CH. 02</span>
              <span>Koleksi Kedai</span>
            </div>
            <h2 class="font-display" style="font-size:var(--text-section);">Kedai berating tertinggi</h2>
          </div>
          <a href="#/kedai" class="btn btn-sm btn-yellow">Lihat semua (${totalStores}) &rarr;</a>
        </div>

        <div class="collectible-grid">${featuredCards}</div>

        <div class="stack-md" style="padding-top:10px;">
          <div>
            <h3 class="font-display" style="font-size:1.2rem;">Foodcourt dengan Meja Bersama</h3>
            <p class="text-muted" style="font-size:0.9rem;">Daftar sekali, pesan dari beberapa kedai, semua terhubung ke meja yang sama.</p>
          </div>
          <div class="foodcourt-grid">${venueCards}</div>
        </div>
      </section>

      <!-- CH. 03: Cara Kerja & Untuk Pemilik UMKM -->
      <section id="cara-kerja" class="stack-lg">
        <div class="manga-chapter-head">
          <div>
            <div class="manga-chapter-kicker">
              <span class="manga-chapter-num">CH. 03</span>
              <span>Alur Pemesanan</span>
            </div>
            <h2 class="font-display" style="font-size:var(--text-section);">Cara kerja untuk pelanggan</h2>
          </div>
          <span class="text-muted" style="font-size:0.875rem;">Melihat-lihat tidak perlu akun</span>
        </div>

        <div class="steps-3">
          <div class="paper-panel reveal-card stack-sm" style="background:var(--pop-yellow);">
            <span class="badge" style="align-self:flex-start;background:var(--paper-card);">LANGKAH 01</span>
            <h3 style="font-size:1.1rem;">Pilih kedai atau foodcourt</h3>
            <p style="font-size:0.92rem;">
              Cari berdasarkan kategori, area, atau jam buka tanpa login terlebih dahulu.
            </p>
          </div>
          <div class="paper-panel reveal-card stack-sm" style="background:var(--pop-sky);">
            <span class="badge" style="align-self:flex-start;background:var(--paper-card);">LANGKAH 02</span>
            <h3 style="font-size:1.1rem;">Pesan &amp; bayar langsung ke toko</h3>
            <p style="font-size:0.92rem;">
              Pilih Dine-in, Take away, atau Pre-order. Bayar Tunai di kasir, QRIS, atau Transfer bank milik toko.
            </p>
          </div>
          <div class="paper-panel reveal-card stack-sm" style="background:var(--pop-mint);">
            <span class="badge" style="align-self:flex-start;background:var(--paper-card);">LANGKAH 03</span>
            <h3 style="font-size:1.1rem;">Pantau antrean &amp; beri ulasan</h3>
            <p style="font-size:0.92rem;">
              Dapatkan nomor antrean harian, tunjukkan kode QR ambil, lalu tulis ulasan setelah pesanan selesai.
            </p>
          </div>
        </div>

        <div class="paper-panel stack-md" style="background:var(--brand-red);color:#FFFFFF;padding:34px;">
          <div class="row-between">
            <div class="stack-sm" style="gap:6px;">
              <span class="badge badge-warn" style="align-self:flex-start;">Untuk Pemilik UMKM Kuliner</span>
              <h2 class="font-display" style="font-size:1.45rem;">Satu aplikasi untuk order online dan kasir di tempat</h2>
            </div>
            <a href="#/register?role=owner" class="btn btn-yellow">Daftarkan Toko Sekarang</a>
          </div>

          <div class="pillars-4">
            <div class="paper-well" style="background:rgba(20,20,20,0.22);border-color:rgba(255,255,255,0.35);color:#FFFFFF;">
              <strong style="display:block;margin-bottom:4px;">Halaman Toko Sendiri</strong>
              <span style="font-size:0.84rem;color:#FFF0EE;">Profil, Maps, menu, rating, serta QR code siap cetak.</span>
            </div>
            <div class="paper-well" style="background:rgba(20,20,20,0.22);border-color:rgba(255,255,255,0.35);color:#FFFFFF;">
              <strong style="display:block;margin-bottom:4px;">Mode Kasir (POS)</strong>
              <span style="font-size:0.84rem;color:#FFF0EE;">Buka pakai PIN pemilik. Tunai, QRIS, transfer &amp; struk.</span>
            </div>
            <div class="paper-well" style="background:rgba(20,20,20,0.22);border-color:rgba(255,255,255,0.35);color:#FFFFFF;">
              <strong style="display:block;margin-bottom:4px;">Laporan Laba Real-time</strong>
              <span style="font-size:0.84rem;color:#FFF0EE;">Online &amp; kasir menyatu: omzet, HPP, biaya, laba bersih.</span>
            </div>
            <div class="paper-well" style="background:rgba(20,20,20,0.22);border-color:rgba(255,255,255,0.35);color:#FFFFFF;">
              <strong style="display:block;margin-bottom:4px;">Simulasi Harga &amp; BEP</strong>
              <span style="font-size:0.84rem;color:#FFF0EE;">Uji ubah harga jual, kenaikan bahan, dan titik impas.</span>
            </div>
          </div>
        </div>
      </section>
    </div>
  `;

  return renderPublicShell('/', html);
}

// ==========================================================================
// 4.4 BERANDA MARKETPLACE (/kedai)
// ==========================================================================
export function renderMarketplacePage() {
  const state = getState();
  const f = state.marketplaceFilter;
  const venues = fetchVenues();
  const { stores, total, page, totalPages } = fetchMarketplaceStores(f);

  const venueSection =
    venues.length > 0 && f.page === 1 && !f.search && f.kategori === 'all' && !f.openOnly
      ? `
        <section class="stack-md">
          <div class="manga-chapter-head">
            <div>
              <div class="manga-chapter-kicker">
                <span class="manga-chapter-num">PUJASERA</span>
                <span>Meja Bersama</span>
              </div>
              <h2 class="font-display" style="font-size:var(--text-section);">Foodcourt</h2>
            </div>
            <span class="text-muted" style="font-size:0.875rem;">Checkout terpisah per kedai di meja yang sama</span>
          </div>
          <div class="foodcourt-grid">
            ${venues.map((v) => renderVenueCard(v)).join('')}
          </div>
        </section>
      `
      : '';

  const html = `
    <div class="container page-section stack-xl">
      <section class="paper-panel stack-md">
        <div class="row-between">
          <div class="stack-sm" style="gap:4px;">
            <div class="manga-chapter-kicker" style="margin-bottom:2px;">
              <span class="manga-chapter-num">KATALOG</span>
              <span>${total} Kedai Terverifikasi</span>
            </div>
            <h1 class="font-display" style="font-size:var(--text-page);">Jelajahi Kedai Kuliner</h1>
            <p class="text-muted" style="font-size:0.92rem;">Lihat semua menu tanpa akun; daftar hanya saat siap Checkout.</p>
          </div>

          <div class="row-wrap">
            <label for="mp-sort" class="text-muted" style="font-size:0.85rem;font-weight:700;">Urutkan:</label>
            <select id="mp-sort" class="select" style="width:auto;min-width:170px;" data-action="mp-sort">
              <option value="rating" ${f.sortBy === 'rating' ? 'selected' : ''}>Rating tertinggi</option>
              <option value="newest" ${f.sortBy === 'newest' ? 'selected' : ''}>Terbaru</option>
              <option value="az" ${f.sortBy === 'az' ? 'selected' : ''}>A–Z</option>
            </select>
          </div>
        </div>

        <div class="search-bar-wrap">
          ${ICONS.search}
          <input
            type="search"
            id="mp-search"
            class="input search-bar-input"
            placeholder="Cari nama kedai, area, foodcourt, atau menu..."
            value="${escapeHtml(f.search)}"
            data-action="mp-search"
          />
        </div>

        <div class="chip-row" role="group" aria-label="Filter kategori kuliner">
          <button type="button" class="chip ${f.kategori === 'all' ? 'is-active' : ''}" data-action="mp-cat" data-cat="all">Semua</button>
          <button type="button" class="chip ${f.kategori === 'makanan_berat' ? 'is-active' : ''}" data-action="mp-cat" data-cat="makanan_berat">Makanan berat</button>
          <button type="button" class="chip ${f.kategori === 'kopi_minuman' ? 'is-active' : ''}" data-action="mp-cat" data-cat="kopi_minuman">Kopi &amp; minuman</button>
          <button type="button" class="chip ${f.kategori === 'jajanan_kue' ? 'is-active' : ''}" data-action="mp-cat" data-cat="jajanan_kue">Jajanan &amp; kue</button>
          <button type="button" class="chip ${f.openOnly ? 'is-active' : ''}" data-action="mp-open-toggle">Buka sekarang</button>
        </div>
      </section>

      ${venueSection}

      <section class="stack-lg">
        <div class="manga-chapter-head">
          <div>
            <h2 class="font-display" style="font-size:var(--text-section);">Kedai (${total})</h2>
          </div>
          <span class="mono-code text-soft" style="font-size:0.8rem;">Halaman ${page} / ${totalPages} &bull; 9 kedai per halaman</span>
        </div>

        ${
          stores.length > 0
            ? `<div class="collectible-grid">${stores.map((s) => renderCollectibleStoreCard(s)).join('')}</div>`
            : `
              <div class="paper-panel stack-sm" style="text-align:center;padding:42px;">
                <strong>Tidak ada kedai yang cocok dengan filter ini.</strong>
                <p class="text-muted">Coba ubah kata kunci pencarian atau tampilkan semua kategori.</p>
                <div>
                  <button type="button" class="btn btn-sm btn-primary" data-action="mp-reset">Reset Filter</button>
                </div>
              </div>
            `
        }

        ${
          totalPages > 1
            ? `
              <div class="pagination-row">
                <span class="text-muted" style="font-size:0.875rem;">Menampilkan ${stores.length} dari ${total} kedai Public</span>
                <div class="row-wrap">
                  <button type="button" class="btn btn-sm btn-outline" ${page <= 1 ? 'disabled' : ''} data-action="mp-page" data-page="${page - 1}">&lsaquo; Sebelumnya</button>
                  ${Array.from({ length: totalPages }, (_, idx) => idx + 1)
                    .map(
                      (p) =>
                        `<button type="button" class="btn btn-sm ${p === page ? 'btn-yellow' : 'btn-outline'}" data-action="mp-page" data-page="${p}">${p}</button>`
                    )
                    .join('')}
                  <button type="button" class="btn btn-sm btn-outline" ${page >= totalPages ? 'disabled' : ''} data-action="mp-page" data-page="${page + 1}">Berikutnya &rsaquo;</button>
                </div>
              </div>
            `
            : ''
        }
      </section>
    </div>
  `;

  return renderPublicShell('/kedai', html);
}

// ==========================================================================
// 4.5 HALAMAN FOODCOURT (/venue/:slug)
// ==========================================================================
export function renderVenuePage(slug, activeCat = 'all') {
  const detail = fetchVenueDetail(slug);
  if (!detail) {
    return renderPublicShell(
      `/venue/${slug}`,
      `<div class="container page-section"><div class="paper-panel stack-sm"><h2>Foodcourt tidak ditemukan</h2><a href="#/kedai" class="btn btn-primary" style="align-self:flex-start;">Kembali ke Marketplace</a></div></div>`
    );
  }

  const { venue, stores, sharedTables } = detail;
  const filteredStores = activeCat === 'all' ? stores : stores.filter((s) => s.kategori === activeCat);
  const state = getState();
  const activeBooking =
    state.activeVenueBooking && state.activeVenueBooking.venueId === venue.id
      ? state.activeVenueBooking
      : null;

  const html = `
    <div class="container page-section stack-xl">
      <div class="storefront-hero">
        <div class="storefront-banner manga-screentone-soft" style="height:140px;">
          ${
            venue.foto_url
              ? `<img src="${escapeHtml(venue.foto_url)}" alt="${escapeHtml(venue.nama)}" />`
              : `<div class="stack-sm" style="align-items:center;text-align:center;">
                  <span class="badge badge-warn">Foodcourt / Pujasera</span>
                  <strong class="mono-code" style="font-size:0.86rem;">${sharedTables.length} Meja Bersama Aktif</strong>
                </div>`
          }
        </div>
        <div class="storefront-body">
          <div class="storefront-top">
            <div class="storefront-identity">
              <div class="storefront-logo" style="background:var(--pop-lavender);color:#fff;">${venue.logo_url ? `<img src="${escapeHtml(venue.logo_url)}" alt="${escapeHtml(venue.nama)}"/>` : 'FC'}</div>
              <div>
                <h1 class="font-display" style="font-size:var(--text-page);">${escapeHtml(venue.nama)}</h1>
                <p class="text-muted" style="font-size:0.92rem;">
                  ${escapeHtml(venue.alamat)} &bull; Buka ${escapeHtml(getTodayHoursLabel(venue.jam_buka))}
                </p>
              </div>
            </div>
            <a href="${escapeHtml(venue.maps_url)}" target="_blank" rel="noopener noreferrer" class="btn btn-outline">
              ${ICONS.mapPin} <span>Petunjuk arah (Maps)</span>
            </a>
          </div>

          <div class="notice-banner is-cobalt">
            ${ICONS.dineIn}
            <div style="flex:1;">
              <strong>Kamu memesan di meja bersama (${sharedTables.length} meja tersedia untuk semua kedai)</strong>
              <p style="font-size:0.88rem;margin-top:3px;">
                Daftar sekali lalu pesan dari beberapa kedai di sini. Tiap kedai memiliki checkout terpisah, namun tetap terhubung ke nomor meja yang sama.
              </p>
              ${
                activeBooking
                  ? `<p style="font-size:0.86rem;margin-top:6px;"><strong>Meja aktifmu saat ini: Meja ${activeBooking.tableNomor}</strong> (dapat langsung dipakai untuk pesan tambahan dari kedai lain di foodcourt ini).</p>`
                  : ''
              }
            </div>
          </div>
        </div>
      </div>

      <section class="stack-lg">
        <div class="chip-row">
          <button type="button" class="chip ${activeCat === 'all' ? 'is-active' : ''}" data-action="venue-cat" data-cat="all">Semua (${stores.length})</button>
          <button type="button" class="chip ${activeCat === 'makanan_berat' ? 'is-active' : ''}" data-action="venue-cat" data-cat="makanan_berat">Makanan berat</button>
          <button type="button" class="chip ${activeCat === 'kopi_minuman' ? 'is-active' : ''}" data-action="venue-cat" data-cat="kopi_minuman">Kopi &amp; minuman</button>
          <button type="button" class="chip ${activeCat === 'jajanan_kue' ? 'is-active' : ''}" data-action="venue-cat" data-cat="jajanan_kue">Jajanan &amp; kue</button>
        </div>

        <div class="collectible-grid">
          ${filteredStores.map((s) => renderCollectibleStoreCard({ ...s, venue })).join('')}
        </div>
      </section>
    </div>
  `;

  return renderPublicShell(`/venue/${slug}`, html);
}

// ==========================================================================
// 4.6 HALAMAN TOKO (/store/:slug)
// ==========================================================================
export function renderStoreDetailPage(slug, { tab = 'menu', menuCat = 'all' } = {}) {
  const detail = fetchStoreDetail(slug);
  if (!detail || (detail.store.mode_toko !== 'public' || detail.store.status_verifikasi !== 'approved')) {
    return renderPublicShell(
      `/store/${slug}`,
      `<div class="container page-section">
        <div class="paper-panel stack-sm">
          <h2>Toko tidak tersedia di marketplace</h2>
          <p class="text-muted">Toko mungkin sedang dalam mode Private POS atau menunggu persetujuan admin.</p>
          <a href="#/kedai" class="btn btn-primary" style="align-self:flex-start;">Lihat Kedai Lain</a>
        </div>
      </div>`
    );
  }

  const { store, products, reviews, tables } = detail;
  const state = getState();
  const profile = getCurrentProfile();
  const isCurrentCartStore = state.cart.storeId === store.id;
  const cartItems = isCurrentCartStore ? state.cart.items : [];
  const cartTotal = cartItems.reduce((sum, i) => sum + i.harga * i.qty, 0);
  const cartQtyTotal = cartItems.reduce((sum, i) => sum + i.qty, 0);
  const openNow = store.isOpenNow;
  const paymentInfo = getStorePaymentInfo(store.id);

  const menuCategories = ['all', ...new Set(products.map((p) => p.kategori))];
  const visibleProducts = menuCat === 'all' ? products : products.filter((p) => p.kategori === menuCat);

  const enabledPayments = Object.entries(store.metode_bayar_aktif || {})
    .filter(([, on]) => on)
    .map(([k]) => PAYMENT_METHOD_LABELS[k] || k)
    .join(', ');

  const daysNames = ['Minggu', 'Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu'];

  const tabBody =
    tab === 'reviews'
      ? `
        <div class="paper-panel stack-md">
          <div class="row-between">
            <div>
              <h2 class="font-display" style="font-size:var(--text-section);">Ulasan Pelanggan</h2>
              <p class="text-muted" style="font-size:0.88rem;">Hanya pelanggan dengan pesanan Selesai di kedai ini yang dapat memberi ulasan.</p>
            </div>
            <div class="row-wrap">
              ${renderStars(store.rating_avg || 5)}
              <strong>${Number(store.rating_avg || 0).toFixed(1).replace('.', ',')} (${store.rating_count} ulasan)</strong>
            </div>
          </div>

          ${
            reviews.length > 0
              ? `<div class="stack-sm">
                  ${reviews
                    .map(
                      (r) => `
                    <div class="paper-well stack-sm" style="gap:5px;">
                      <div class="row-between">
                        <strong>${escapeHtml(r.nama_pelanggan)}</strong>
                        <span class="text-soft" style="font-size:0.8rem;">${escapeHtml(formatDateTimeId(r.created_at))}</span>
                      </div>
                      <div class="row-wrap" style="gap:4px;">${renderStars(r.rating)}</div>
                      ${r.komentar ? `<p style="font-size:0.94rem;">${escapeHtml(r.komentar)}</p>` : ''}
                    </div>
                  `
                    )
                    .join('')}
                </div>`
              : `<p class="text-muted">Belum ada ulasan tertulis untuk kedai ini.</p>`
          }
        </div>
      `
      : tab === 'info'
      ? `
        <div class="paper-panel stack-md">
          <h2 class="font-display" style="font-size:var(--text-section);">Informasi &amp; Jam Operasional</h2>
          <p>${escapeHtml(store.deskripsi)}</p>
          <div class="stack-sm" style="font-size:0.94rem;">
            <div><strong>Alamat:</strong> ${escapeHtml(store.alamat)} (Area: ${escapeHtml(store.area)})</div>
            <div><strong>Metode Pembayaran Diterima:</strong> ${escapeHtml(enabledPayments || 'Tunai di kasir')}</div>
            <div>
              <strong>Aturan Dine-in:</strong>
              ${
                store.venue
                  ? `Menggunakan meja bersama di ${escapeHtml(store.venue.nama)} (${tables.length} meja, durasi ${store.venue.durasi_meja_menit || 90} menit).`
                  : store.pakai_nomor_meja
                  ? `Memilih dari ${tables.length} nomor meja toko (durasi pemakaian ${store.durasi_meja_menit} menit).`
                  : `Tanpa nomor meja — cukup isi nama dan pelayan memanggil saat pesanan siap.`
              }
            </div>
            ${
              paymentInfo?.bank && store.metode_bayar_aktif?.transfer
                ? `<div class="text-muted" style="font-size:0.86rem;">Rekening transfer toko tampil setelah membuat pesanan.</div>`
                : ''
            }
          </div>
          <div class="data-table-wrap">
            <table class="data-table">
              <thead><tr><th>Hari</th><th>Jam Buka</th></tr></thead>
              <tbody>
                ${daysNames
                  .map((dn, idx) => {
                    const cfg = store.jam_buka?.[String(idx)];
                    return `<tr><td>${dn}</td><td>${cfg && !cfg.closed ? `${cfg.open} – ${cfg.close}` : '<span class="badge badge-err">Tutup</span>'}</td></tr>`;
                  })
                  .join('')}
              </tbody>
            </table>
          </div>
        </div>
      `
      : `
        <div class="stack-lg">
          <div class="row-between">
            <h2 class="font-display" style="font-size:var(--text-page);">MENU KOLEKTIBEL</h2>
            <div class="chip-row">
              ${menuCategories
                .map(
                  (cat) => `
                <button type="button" class="chip ${menuCat === cat ? 'is-active' : ''}" data-action="store-menu-cat" data-cat="${escapeHtml(cat)}">
                  ${cat === 'all' ? 'Semua' : escapeHtml(cat)}
                </button>
              `
                )
                .join('')}
            </div>
          </div>

          ${
            !openNow
              ? `<div class="notice-banner is-err"><strong>Kedai sedang tutup saat ini.</strong><span> Kamu masih bisa melihat daftar menu, namun pemesanan dibuka kembali pada jam operasional (${escapeHtml(getTodayHoursLabel(store.jam_buka))}).</span></div>`
              : ''
          }

          <div class="menu-grid">
            ${visibleProducts
              .map((p, idx) => {
                const qty = cartItems.find((ci) => ci.productId === p.id)?.qty || 0;
                return renderProductMenuCard(p, { cartQty: qty, storeOpen: openNow, index: idx });
              })
              .join('')}
          </div>
        </div>
      `;

  const html = `
    <div class="container page-section stack-xl">
      <section class="storefront-hero">
        <div class="storefront-banner manga-screentone-soft">
          ${
            store.foto_url
              ? `<img src="${escapeHtml(store.foto_url)}" alt="Banner ${escapeHtml(store.nama)}" />`
              : `<div class="row-wrap">${FOOD_ART.main} <span class="badge badge-warn">Banner ${escapeHtml(CATEGORY_LABELS[store.kategori] || '')}</span></div>`
          }
          <div style="position:absolute;top:14px;right:14px;" class="row-wrap">
            <button type="button" class="btn btn-sm btn-yellow" data-action="share-store" data-store-id="${escapeHtml(store.id)}">
              ${ICONS.share} <span>Bagikan</span>
            </button>
          </div>
        </div>

        <div class="storefront-body">
          <div class="storefront-top">
            <div class="storefront-identity">
              <div class="storefront-logo">${renderAssetLogo(store)}</div>
              <div class="stack-sm" style="gap:5px;">
                <div class="row-wrap" style="gap:10px;">
                  <h1 class="font-display" style="font-size:var(--text-page);">${escapeHtml(store.nama)}</h1>
                  <span class="badge ${openNow ? 'badge-ok' : 'badge-err'}">${openNow ? 'Buka' : 'Tutup'}</span>
                  ${store.metode_aktif?.pre_order ? `<span class="badge badge-warn">PRE-ORDER</span>` : ''}
                </div>
                <div class="row-wrap text-muted" style="font-size:0.9rem;gap:12px;">
                  <span>★ ${Number(store.rating_avg || 0).toFixed(1).replace('.', ',')} (${store.rating_count} ulasan)</span>
                  <span>&bull; Area: ${escapeHtml(store.area)}</span>
                  <span>&bull; ${escapeHtml(getTodayHoursLabel(store.jam_buka))}</span>
                </div>
                ${
                  store.venue
                    ? `<a href="#/venue/${escapeHtml(store.venue.slug)}" class="text-cobalt" style="font-size:0.88rem;font-weight:700;">
                        Berlokasi di ${escapeHtml(store.venue.nama)} (Meja Bersama) &rarr;
                      </a>`
                    : ''
                }
              </div>
            </div>

            <a href="${escapeHtml(store.maps_url)}" target="_blank" rel="noopener noreferrer" class="btn btn-outline">
              ${ICONS.mapPin} <span>Petunjuk arah (Maps)</span>
            </a>
          </div>

          <p class="text-muted" style="font-size:0.96rem;max-width:68ch;">${escapeHtml(store.deskripsi)}</p>

          <div class="mode-bento-bar" aria-label="Mode layanan tersedia">
            <div class="mode-bento-cell ${store.metode_aktif?.dine_in ? '' : 'is-inactive'}">
              ${ICONS.dineIn}
              <span>DINE-IN ${store.metode_aktif?.dine_in ? '' : '(Nonaktif)'}</span>
            </div>
            <div class="mode-bento-cell ${store.metode_aktif?.take_away ? '' : 'is-inactive'}">
              ${ICONS.takeAway}
              <span>TAKE AWAY ${store.metode_aktif?.take_away ? '' : '(Nonaktif)'}</span>
            </div>
            <div class="mode-bento-cell ${store.metode_aktif?.pre_order ? '' : 'is-inactive'}">
              ${ICONS.preOrder}
              <span>PRE-ORDER ${store.metode_aktif?.pre_order ? '' : '(Nonaktif)'}</span>
            </div>
          </div>
        </div>
      </section>

      <div class="store-split">
        <div class="stack-lg">
          <div class="tab-strip" role="tablist">
            <button type="button" class="tab-pill ${tab === 'menu' ? 'is-active' : ''}" data-action="store-tab" data-tab="menu">Menu (${products.length})</button>
            <button type="button" class="tab-pill ${tab === 'reviews' ? 'is-active' : ''}" data-action="store-tab" data-tab="reviews">Ulasan (${reviews.length})</button>
            <button type="button" class="tab-pill ${tab === 'info' ? 'is-active' : ''}" data-action="store-tab" data-tab="info">Info &amp; Jam</button>
          </div>
          ${tabBody}
        </div>

        <aside class="paper-panel sticky-aside stack-md" aria-label="Keranjang belanja">
          <div class="row-between">
            <h2 class="font-display" style="font-size:1.2rem;">Keranjang (1 toko)</h2>
            ${cartItems.length > 0 ? `<button type="button" class="btn btn-sm btn-outline" data-action="clear-cart">Kosongkan</button>` : ''}
          </div>

          ${
            state.cart.storeId && !isCurrentCartStore && state.cart.items.length > 0
              ? `
                <div class="notice-banner is-warn">
                  <div>
                    <strong>Keranjang masih berisi pesanan dari ${escapeHtml(state.cart.storeName)}.</strong>
                    <p style="font-size:0.84rem;margin-top:4px;">Satu checkout hanya untuk satu toko. Kamu bisa checkout toko tersebut atau menambahkan menu di sini untuk menggantinya.</p>
                    <a href="#/checkout" class="btn btn-sm btn-yellow" style="margin-top:10px;">Ke Checkout ${escapeHtml(state.cart.storeName)}</a>
                  </div>
                </div>
              `
              : ''
          }

          ${
            cartItems.length > 0
              ? `
                <div class="stack-sm">
                  ${cartItems
                    .map(
                      (item) => `
                    <div class="row-between" style="padding-bottom:10px;border-bottom:1px solid var(--border-line);">
                      <div style="min-width:0;flex:1;">
                        <div style="font-weight:700;font-size:0.94rem;">${escapeHtml(item.nama)}</div>
                        <div class="text-soft" style="font-size:0.8rem;">${formatRupiah(item.harga)} &times; ${item.qty}</div>
                      </div>
                      <div class="row-wrap" style="gap:8px;">
                        <div class="qty-control">
                          <button type="button" class="qty-btn" data-action="menu-qty" data-product-id="${escapeHtml(item.productId)}" data-delta="-1">-</button>
                          <strong class="mono-code" style="font-size:0.84rem;">${item.qty}</strong>
                          <button type="button" class="qty-btn" data-action="menu-qty" data-product-id="${escapeHtml(item.productId)}" data-delta="1">+</button>
                        </div>
                        <strong class="mono-code" style="min-width:78px;text-align:right;font-size:0.9rem;">${formatRupiah(item.harga * item.qty)}</strong>
                      </div>
                    </div>
                  `
                    )
                    .join('')}
                </div>

                <div class="row-between" style="font-size:1.08rem;">
                  <strong>Total</strong>
                  <strong class="font-display" style="font-size:1.35rem;">${formatRupiah(cartTotal)}</strong>
                </div>

                <a href="#/checkout" class="btn btn-lg btn-primary btn-block">
                  Checkout Sekarang ${ICONS.arrowRight}
                </a>
                ${
                  !profile
                    ? `<p class="text-soft" style="font-size:0.8rem;text-align:center;">Belum punya akun? Daftar saat Checkout, keranjang tetap utuh.</p>`
                    : ''
                }
              `
              : `
                <div class="paper-well" style="text-align:center;padding:24px 16px;">
                  <p class="text-muted" style="font-size:0.9rem;">Pilih menu di sebelah kiri untuk mulai memesan.</p>
                </div>
              `
          }
        </aside>
      </div>

      ${
        cartItems.length > 0
          ? `<a href="#/checkout" class="mobile-cart-bar">
              <span>LIHAT KERANJANG (${cartQtyTotal})</span>
              <span class="mono-code">${formatRupiah(cartTotal)} &rarr;</span>
            </a>`
          : ''
      }
    </div>
  `;

  return renderPublicShell(`/store/${slug}`, html);
}

// ==========================================================================
// 4.1 LOGIN & DAFTAR (/login, /register)
// ==========================================================================
export function renderAuthPage({ mode = 'login', defaultRole = 'customer', redirectTo = '' } = {}) {
  const state = getState();
  const hasGuestCart = state.cart.items.length > 0;

  const html = `
    <div class="container page-section">
      <div class="auth-split">
        <div class="auth-cobalt-pane">
          <div class="stack-md">
            <div class="row-wrap">
              <span class="brand-mark">${ICONS.brand}</span>
              <strong class="font-display" style="font-size:1.3rem;">FINDINEER</strong>
            </div>
            <h1 class="hero-title" style="font-size:2.1rem;color:#FFFFFF;">
              Pesan makanan favorit dari kedai &amp; foodcourt
              <span class="badge badge-warn" style="font-size:1rem;padding:4px 10px;margin-top:6px;">dekat kamu!</span>
            </h1>
            <p style="color:#FFF1F0;font-size:0.98rem;line-height:1.6;">
              Daftar sekali dengan nama dan nomor WhatsApp tanpa OTP. Pesan di berbagai kedai, pilih meja bersama, atau kelola toko UMKM milikmu sendiri.
            </p>
          </div>

          <div class="stack-sm" style="border-top:1.5px solid rgba(255,255,255,0.28);padding-top:18px;">
            <strong style="font-size:0.86rem;color:var(--pop-yellow);">Coba Cepat Peran Demo (Preview Tanpa Backend):</strong>
            <div class="row-wrap">
              <button type="button" class="btn btn-sm btn-yellow" data-action="demo-login" data-role="customer">Masuk Pelanggan (Rina)</button>
              <button type="button" class="btn btn-sm btn-outline" data-action="demo-login" data-role="owner">Masuk Pemilik (Budi)</button>
              <button type="button" class="btn btn-sm btn-outline" data-action="demo-login" data-role="admin">Masuk Admin</button>
            </div>
            <span style="font-size:0.8rem;color:#FFE2DF;">Kata sandi akun demo: <code>password123</code> &bull; PIN Kasir: <code>1234</code></span>
          </div>
        </div>

        <div class="paper-panel stack-md">
          <div class="tab-strip">
            <button type="button" class="tab-pill ${mode === 'login' ? 'is-active' : ''}" data-action="auth-switch" data-mode="login">Masuk</button>
            <button type="button" class="tab-pill ${mode === 'register' ? 'is-active' : ''}" data-action="auth-switch" data-mode="register">Daftar</button>
          </div>

          ${
            hasGuestCart
              ? `<div class="notice-banner is-cobalt">
                  ${ICONS.cart}
                  <span>Keranjang dari <strong>${escapeHtml(state.cart.storeName)}</strong> (${state.cart.items.reduce((s, i) => s + i.qty, 0)} item) akan otomatis kembali ke Checkout setelah kamu masuk atau mendaftar.</span>
                </div>`
              : ''
          }

          ${
            mode === 'login'
              ? `
                <form id="login-form" class="stack-md" data-redirect="${escapeHtml(redirectTo)}">
                  <div class="field">
                    <label class="field-label" for="login-wa">Nomor WhatsApp</label>
                    <input id="login-wa" name="noWa" type="tel" class="input" placeholder="081300000001" required />
                    <span class="field-hint">Otomatis dinormalisasi ke format 62…</span>
                  </div>
                  <div class="field">
                    <label class="field-label" for="login-pass">Kata sandi</label>
                    <input id="login-pass" name="password" type="password" class="input" placeholder="Minimal 8 karakter" required minlength="8" />
                  </div>
                  <button type="submit" class="btn btn-lg btn-primary btn-block">Masuk ke FINDINEER</button>
                  <p class="text-muted" style="font-size:0.88rem;text-align:center;">
                    Belum punya akun? <a href="#/register" class="text-cobalt" style="font-weight:700;">Daftar sekarang</a>
                  </p>
                </form>
              `
              : `
                <form id="register-form" class="stack-md" data-redirect="${escapeHtml(redirectTo)}">
                  <div class="field">
                    <label class="field-label" for="reg-nama">Nama lengkap</label>
                    <input id="reg-nama" name="nama" type="text" class="input" placeholder="Rina Anggraini" required />
                  </div>
                  <div class="field">
                    <label class="field-label" for="reg-wa">Nomor WhatsApp</label>
                    <input id="reg-wa" name="noWa" type="tel" class="input" placeholder="0812 3456 7890" required />
                  </div>
                  <div class="field">
                    <label class="field-label" for="reg-pass">Kata sandi</label>
                    <input id="reg-pass" name="password" type="password" class="input" placeholder="Minimal 8 karakter" required minlength="8" />
                  </div>
                  <div class="field">
                    <span class="field-label">Daftar sebagai</span>
                    <div class="row-wrap">
                      <label class="chip ${defaultRole === 'customer' ? 'is-active' : ''}" style="flex:1;justify-content:center;">
                        <input type="radio" name="role" value="customer" ${defaultRole === 'customer' ? 'checked' : ''} style="display:none;" data-action="reg-role-radio" />
                        Pelanggan
                      </label>
                      <label class="chip ${defaultRole === 'owner' ? 'is-active' : ''}" style="flex:1;justify-content:center;">
                        <input type="radio" name="role" value="owner" ${defaultRole === 'owner' ? 'checked' : ''} style="display:none;" data-action="reg-role-radio" />
                        Pemilik UMKM
                      </label>
                    </div>
                  </div>
                  <label class="checkbox-row">
                    <input type="checkbox" name="consent" checked required />
                    <span>Nomor WhatsApp dipakai untuk notifikasi status pesanan dan kontak dari kedai.</span>
                  </label>
                  <div class="paper-well" style="font-size:0.84rem;">
                    <strong>Catatan Pemilik UMKM:</strong> Setelah buat akun, pemilik langsung melanjutkan ke langkah 2: mengisi <em>Profil Toko</em> (logo, alamat, link Google Maps, deskripsi). Admin dibuat manual lewat SQL.
                  </div>
                  <button type="submit" class="btn btn-lg btn-primary btn-block">Buat Akun</button>
                </form>
              `
          }
        </div>
      </div>
    </div>
  `;

  return renderPublicShell(mode === 'login' ? '/login' : '/register', html);
}

// ==========================================================================
// DEDICATED ACCOUNT PAGE (/account) — Unified Profile & Role Workspace Switcher
// ==========================================================================
export function renderAccountPage() {
  const state = getState();
  const profile = getCurrentProfile();

  if (!profile) {
    return renderPublicShell(
      '/account',
      `<div class="container page-section stack-lg">
        <div class="paper-panel paper-panel-accent-red stack-md" style="max-width:600px;margin:auto;text-align:center;padding:34px;">
          <div style="margin:auto;width:54px;height:54px;border-radius:14px;background:var(--pop-yellow);border:var(--border-subtle);display:grid;place-items:center;">${ICONS.user}</div>
          <span class="manga-chapter-kicker" style="margin:auto;"><span class="manga-chapter-num">AKUN</span> PUSAT PROFIL FINDINEER</span>
          <h1 class="font-display" style="font-size:1.6rem;">Masuk untuk mengelola akunmu</h1>
          <p class="text-muted">Jelajah kedai dan tambah ke keranjang bisa dilakukan tanpa akun. Masuk dengan nomor WhatsApp untuk melihat profil, pesanan aktif, atau mengelola toko UMKM.</p>
          <div class="row-wrap" style="justify-content:center;">
            <a href="#/login?redirect=/account" class="btn btn-primary btn-lg">Masuk Sekarang</a>
            <a href="#/register?redirect=/account" class="btn btn-yellow btn-lg">Daftar Akun Baru</a>
          </div>
          <div class="paper-well stack-sm" style="text-align:left;">
            <strong style="font-size:0.84rem;">Coba Instan Akun Demo (Preview):</strong>
            <div class="row-wrap">
              <button type="button" class="btn btn-sm btn-yellow" data-action="demo-login" data-role="customer" data-redirect="/account">Pelanggan (Rina)</button>
              <button type="button" class="btn btn-sm btn-outline" data-action="demo-login" data-role="owner" data-redirect="/account">Pemilik (Budi)</button>
              <button type="button" class="btn btn-sm btn-outline" data-action="demo-login" data-role="admin" data-redirect="/account">Admin</button>
            </div>
          </div>
        </div>
      </div>`
    );
  }

  const cartCount = state.cart.items.reduce((sum, i) => sum + i.qty, 0);
  const notifs = fetchNotifications();
  const unreadCount = notifs.filter((n) => !n.sudah_dibaca).length;
  const myOrders = fetchMyOrders();
  const activeOrdersCount = myOrders.filter((o) => !['completed', 'rejected', 'cancelled'].includes(o.status_pesanan)).length;
  const storeOrdersCount = profile.store
    ? fetchStoreOrders(profile.store.id).filter((o) => !['completed', 'rejected', 'cancelled'].includes(o.status_pesanan)).length
    : 0;

  const roleLabels = {
    customer: 'Pelanggan Kuliner',
    owner: 'Pemilik Toko UMKM',
    admin: 'Admin Platform',
  };
  const roleLabel = roleLabels[profile.role] || profile.role;

  const roleWorkspaceCards =
    profile.role === 'owner'
      ? `
        <div class="account-role-card reveal-card">
          <div class="stack-sm">
            <span class="badge badge-warn" style="align-self:flex-start;">TOKO UMKM</span>
            <h3 class="font-display" style="font-size:1.18rem;">
              ${profile.store ? escapeHtml(profile.store.nama) : 'Lengkapi Profil Toko'}
            </h3>
            <p class="text-muted" style="font-size:0.86rem;">
              ${
                profile.store
                  ? `Status verifikasi: <strong>${escapeHtml(profile.store.status_verifikasi)}</strong> &bull; ${storeOrdersCount} pesanan aktif.`
                  : 'Akun pemilikmu siap. Buat profil kedai untuk mulai menerima pesanan dan menggunakan Kasir POS.'
              }
            </p>
          </div>
          <a href="${profile.store ? '#/owner/dashboard' : '#/owner/setup'}" class="btn btn-primary btn-block">
            ${profile.store ? 'Buka Dashboard Toko' : 'Buat Profil Toko'} ${ICONS.arrowRight}
          </a>
        </div>
        ${
          profile.store
            ? `
              <div class="account-role-card reveal-card">
                <div class="stack-sm">
                  <span class="badge badge-ok" style="align-self:flex-start;">KASIR / POS</span>
                  <h3 class="font-display" style="font-size:1.18rem;">Mode Kasir Cepat</h3>
                  <p class="text-muted" style="font-size:0.86rem;">Catat transaksi dine-in &amp; take-away di toko, kelola antrean online, dan cetak struk dengan PIN toko.</p>
                </div>
                <a href="#/pos" class="btn btn-yellow btn-block">${ICONS.cashier} Buka Mode Kasir</a>
              </div>
              <div class="account-role-card reveal-card">
                <div class="stack-sm">
                  <span class="badge badge-cobalt" style="align-self:flex-start;">OPERASIONAL</span>
                  <h3 class="font-display" style="font-size:1.18rem;">Pesanan, Laporan &amp; Simulasi</h3>
                  <p class="text-muted" style="font-size:0.86rem;">Pantau Kanban pesanan online, laba HPP real-time, dan simulasi proyeksi keuntungan 30 hari.</p>
                </div>
                <div class="row-wrap">
                  <a href="#/owner/orders" class="btn btn-sm btn-outline" style="flex:1;">Pesanan Masuk</a>
                  <a href="#/owner/reports" class="btn btn-sm btn-outline" style="flex:1;">Laporan HPP</a>
                </div>
              </div>
            `
            : ''
        }
      `
      : profile.role === 'admin'
      ? `
        <div class="account-role-card reveal-card">
          <div class="stack-sm">
            <span class="badge badge-warn" style="align-self:flex-start;">ADMIN PANEL</span>
            <h3 class="font-display" style="font-size:1.18rem;">Verifikasi &amp; Pujasera</h3>
            <p class="text-muted" style="font-size:0.86rem;">Tinjau pendaftaran toko baru, moderasi ulasan pelanggan, dan kelola daftar foodcourt meja bersama.</p>
          </div>
          <a href="#/admin/stores" class="btn btn-primary btn-block">${ICONS.shield} Buka Admin Platform</a>
        </div>
        <div class="account-role-card reveal-card">
          <div class="stack-sm">
            <span class="badge badge-ok" style="align-self:flex-start;">ETALASE PUBLIK</span>
            <h3 class="font-display" style="font-size:1.18rem;">Marketplace &amp; Pesanan</h3>
            <p class="text-muted" style="font-size:0.86rem;">Lihat tampilan etalase publik seperti yang dilihat pelanggan di beranda dan halaman kedai.</p>
          </div>
          <a href="#/kedai" class="btn btn-yellow btn-block">${ICONS.store} Jelajahi Kedai</a>
        </div>
      `
      : `
        <div class="account-role-card reveal-card">
          <div class="stack-sm">
            <span class="badge badge-warn" style="align-self:flex-start;">PESANAN SAYA</span>
            <h3 class="font-display" style="font-size:1.18rem;">${activeOrdersCount} Pesanan Aktif</h3>
            <p class="text-muted" style="font-size:0.86rem;">Pantau antrean dapur real-time, unggah bukti QRIS/transfer, tunjukkan QR ambil, dan beri ulasan.</p>
          </div>
          <a href="#/orders" class="btn btn-primary btn-block">${ICONS.receipt} Lihat Semua Pesanan (${myOrders.length})</a>
        </div>
        <div class="account-role-card reveal-card">
          <div class="stack-sm">
            <span class="badge badge-ok" style="align-self:flex-start;">PENEMUAN KULINER</span>
            <h3 class="font-display" style="font-size:1.18rem;">${cartCount > 0 ? `Keranjang: ${cartCount} Item` : 'Jelajah Kedai &amp; Pujasera'}</h3>
            <p class="text-muted" style="font-size:0.86rem;">${cartCount > 0 ? `Ada menu dari ${escapeHtml(state.cart.storeName)} menunggumu di checkout.` : 'Temukan makanan berat, kopi, jajanan, dan meja bersama di pujasera sekitar.'}</p>
          </div>
          <a href="${cartCount > 0 ? '#/checkout' : '#/kedai'}" class="btn btn-yellow btn-block">
            ${cartCount > 0 ? `${ICONS.cart} Lanjut Checkout` : `${ICONS.store} Jelajahi Kedai`}
          </a>
        </div>
      `;

  const html = `
    <div class="container page-section stack-lg">
      <div class="account-hero-banner">
        <div class="row-wrap" style="gap:18px;">
          <div class="account-avatar">${escapeHtml(getInitials(profile.nama))}</div>
          <div class="stack-sm" style="gap:6px;">
            <div class="row-wrap" style="gap:8px;">
              <span class="badge badge-warn">${escapeHtml(roleLabel)}</span>
              <span class="badge" style="background:rgba(255,255,255,0.16);color:#FFFFFF;border-color:rgba(255,255,255,0.45);">
                ${escapeHtml(BACKEND_INTEGRATION_STATUS.mode)}
              </span>
            </div>
            <h1 class="font-display" style="font-size:clamp(1.45rem,3vw,2.05rem);color:#FFFFFF;">${escapeHtml(profile.nama)}</h1>
            <div class="mono-code" style="font-size:0.84rem;color:#FFF1DC;">WhatsApp: ${escapeHtml(profile.no_wa)}</div>
          </div>
        </div>
        <div class="row-wrap">
          <button type="button" class="btn btn-yellow" data-action="open-notifications">
            ${ICONS.bell} Notifikasi ${unreadCount > 0 ? `<span class="badge badge-err">${unreadCount}</span>` : ''}
          </button>
          <button type="button" class="btn btn-outline" data-action="logout">Keluar</button>
        </div>
      </div>

      <section class="stack-md">
        <div>
          <span class="manga-chapter-kicker"><span class="manga-chapter-num">AKSES PERAN</span> RUANG KERJA KAMU</span>
          <h2 class="font-display" style="font-size:var(--text-section);">Menu sesuai peran akun</h2>
        </div>
        <div class="account-grid">${roleWorkspaceCards}</div>
      </section>

      <div class="merchant-2col">
        <div class="paper-panel paper-panel-accent-yellow stack-md">
          <div>
            <span class="manga-chapter-kicker"><span class="manga-chapter-num">PREFERENSI</span> NOTIFIKASI &amp; SUARA</span>
            <h2 class="font-display" style="font-size:1.2rem;">Peringatan Status Pesanan</h2>
          </div>
          <div class="paper-well row-between">
            <div>
              <strong>Suara Antrean &amp; Checkout</strong>
              <div class="text-muted" style="font-size:0.84rem;">Memutar bunyi penanda saat pesanan baru dibuat atau dikonfirmasi.</div>
            </div>
            <button type="button" class="btn btn-sm ${state.soundEnabled ? 'btn-ok' : 'btn-outline'}" data-action="toggle-sound">
              ${state.soundEnabled ? 'Aktif' : 'Nonaktif'}
            </button>
          </div>
          <div class="paper-well row-between">
            <div>
              <strong>Notifikasi Browser / Push</strong>
              <div class="text-muted" style="font-size:0.84rem;">Terima pembaruan status saat menunggu makanan selesai.</div>
            </div>
            <button type="button" class="btn btn-sm ${state.pushEnabled ? 'btn-ok' : 'btn-yellow'}" data-action="enable-push">
              ${state.pushEnabled ? 'Aktif' : 'Aktifkan'}
            </button>
          </div>
        </div>

        <div class="paper-panel paper-panel-accent-red stack-md">
          <div>
            <span class="manga-chapter-kicker"><span class="manga-chapter-num">PREVIEW DEMO</span> GANTI PERAN UJI</span>
            <h2 class="font-display" style="font-size:1.2rem;">Beralih Cepat Antar Peran</h2>
          </div>
          <p class="text-muted" style="font-size:0.88rem;">
            Untuk meninjau seluruh alur Pelanggan, Pemilik UMKM, Kasir POS, dan Admin Platform dalam demo lokal browser.
          </p>
          <div class="stack-sm">
            <button type="button" class="btn ${profile.role === 'customer' ? 'btn-yellow' : 'btn-outline'} btn-block" data-action="demo-login" data-role="customer" data-redirect="/account">
              ${profile.role === 'customer' ? 'Sedang Aktif: ' : 'Masuk Sebagai '}Pelanggan (Rina)
            </button>
            <button type="button" class="btn ${profile.role === 'owner' ? 'btn-yellow' : 'btn-outline'} btn-block" data-action="demo-login" data-role="owner" data-redirect="/owner/dashboard">
              ${profile.role === 'owner' ? 'Sedang Aktif: ' : 'Masuk Sebagai '}Pemilik UMKM (Budi)
            </button>
            <button type="button" class="btn ${profile.role === 'admin' ? 'btn-yellow' : 'btn-outline'} btn-block" data-action="demo-login" data-role="admin" data-redirect="/admin/stores">
              ${profile.role === 'admin' ? 'Sedang Aktif: ' : 'Masuk Sebagai '}Admin Platform
            </button>
          </div>
          <div style="border-top:1px solid var(--border-line);padding-top:12px;" class="row-between">
            <span class="text-soft" style="font-size:0.8rem;">Ingin kembali ke kondisi awal demo?</span>
            <button type="button" class="btn btn-sm btn-danger-outline" data-action="reset-demo-data">Reset Data</button>
          </div>
        </div>
      </div>
    </div>
  `;

  return renderPublicShell('/account', html);
}
