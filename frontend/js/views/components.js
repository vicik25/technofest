/**
 * views/components.js — Shared UI components (Red Neo-Brutalism x Playful Food UI)
 */

import { ICONS, renderStars } from '../icons.js';
import { getFoodArtForCategory } from '../foodArt.js';
import { getState } from '../state.js';
import { fetchNotifications, getCurrentProfile } from '../apiAdapter.js';
import {
  CATEGORY_CARD_CODES,
  CATEGORY_LABELS,
  SERVICE_MODE_LABELS,
  escapeHtml,
  formatRupiah,
  formatShortRupiah,
  getInitials,
  getTodayHoursLabel,
  isStoreOpenNow,
} from '../utils.js';

export function renderAssetLogo(entity, cls = '') {
  if (entity?.logo_url) {
    return `<img src="${escapeHtml(entity.logo_url)}" alt="Logo ${escapeHtml(entity.nama || '')}" class="${cls}" />`;
  }
  return `<span>${escapeHtml(getInitials(entity?.nama || 'FN'))}</span>`;
}

function getStoreDexCode(store) {
  const { db } = getState();
  const idx = db.stores.findIndex((s) => s.id === store.id || s.slug === store.slug);
  const num = idx >= 0 ? idx + 1 : 1;
  return `#${String(num).padStart(3, '0')}`;
}

export function renderPublicShell(activeRoute, contentHtml) {
  const state = getState();
  const profile = getCurrentProfile();
  const cartCount = state.cart.items.reduce((sum, i) => sum + i.qty, 0);
  const unreadNotif = profile ? fetchNotifications().filter((n) => !n.sudah_dibaca).length : 0;

  let roleLink = '';
  if (profile?.role === 'owner') {
    roleLink = `<a href="#/owner/dashboard" class="btn btn-sm btn-yellow">Toko<span class="header-role-label">&nbsp;Saya</span></a>`;
  } else if (profile?.role === 'admin') {
    roleLink = `<a href="#/admin/stores" class="btn btn-sm btn-yellow">Admin<span class="header-role-label">&nbsp;Panel</span></a>`;
  }

  return `
    <div class="public-shell">
      <header class="site-header">
        <div class="container site-header-inner">
          <a href="#/" class="brand-link">
            <span class="brand-mark">${ICONS.brand}</span>
            <span>FINDINEER</span>
          </a>

          <nav class="header-nav" aria-label="Navigasi utama">
            <a href="#/" class="header-nav-link ${activeRoute === '/' ? 'is-active' : ''}">Beranda</a>
            <a href="#/kedai" class="header-nav-link ${activeRoute.startsWith('/kedai') || activeRoute.startsWith('/venue') || activeRoute.startsWith('/store') ? 'is-active' : ''}">Kedai &amp; Foodcourt</a>
            <a href="#/?section=cara-kerja" class="header-nav-link" data-scroll-how="1">Cara Kerja</a>
            ${profile?.role === 'customer' || !profile ? `<a href="#/orders" class="header-nav-link ${activeRoute === '/orders' ? 'is-active' : ''}">Pesanan Saya</a>` : ''}
          </nav>

          <div class="header-actions">
            ${roleLink}
            ${
              cartCount > 0
                ? `<a href="#/checkout" class="btn btn-sm btn-yellow header-cart-btn" title="Keranjang ${escapeHtml(state.cart.storeName)}">
                    ${ICONS.cart} <span>Keranjang (${cartCount})</span>
                  </a>`
                : `<a href="#/kedai" class="btn btn-sm btn-outline header-cart-btn" aria-label="Keranjang">
                    ${ICONS.cart} <span>(${cartCount})</span>
                  </a>`
            }
            ${
              profile
                ? `
                  <button type="button" class="btn btn-sm btn-outline" data-action="open-notifications" aria-label="Notifikasi">
                    ${ICONS.bell} ${unreadNotif > 0 ? `<span class="badge badge-warn">${unreadNotif}</span>` : ''}
                  </button>
                  <button type="button" class="btn btn-sm btn-outline" data-action="open-account-menu">
                    ${ICONS.user} <span>${escapeHtml(profile.nama.split(' ')[0])}</span>
                  </button>
                `
                : `
                  <a href="#/login" class="btn btn-sm btn-outline">Masuk</a>
                  <a href="#/register" class="btn btn-sm btn-primary">Daftar</a>
                `
            }
          </div>
        </div>
      </header>

      <main class="main-public">${contentHtml}</main>

      <footer class="site-footer">
        <div class="container footer-grid">
          <div class="stack-sm">
            <div class="row-wrap">
              <span class="brand-mark">${ICONS.brand}</span>
              <strong class="font-display" style="font-size:1.22rem;">FINDINEER</strong>
            </div>
            <p class="text-muted" style="font-size:0.9rem;max-width:42ch;line-height:1.6;">
              Marketplace kuliner lokal khusus UMKM &amp; pujasera. Pengunjung menjelajah tanpa akun; pemilik mengelola halaman toko, kasir POS, laporan laba HPP, dan simulasi bisnis.
            </p>
            <p class="text-soft mono-code" style="font-size:0.75rem;">
              Tunai, QRIS &amp; Transfer langsung ke toko &bull; Tanpa kurir.
            </p>
          </div>

          <div class="stack-sm">
            <strong style="font-size:0.92rem;">Pelanggan</strong>
            <div class="footer-links">
              <a href="#/kedai">Jelajahi Semua Kedai</a>
              <a href="#/venue/foodcourt-pesisir-plaza">Foodcourt Pesisir Plaza</a>
              <a href="#/orders">Riwayat &amp; Status Pesanan</a>
              <a href="#/register">Daftar Pelanggan</a>
            </div>
          </div>

          <div class="stack-sm">
            <strong style="font-size:0.92rem;">UMKM &amp; Pengelola</strong>
            <div class="footer-links">
              <a href="#/register?role=owner">Daftarkan Toko UMKM</a>
              <a href="#/login">Masuk Pemilik / Admin</a>
              <a href="#/" data-action="open-demo-switcher">Ganti Akun Demo (Preview)</a>
              <a href="#/" data-action="reset-demo-data">Reset Data Simulasi</a>
            </div>
          </div>
        </div>
      </footer>

      <nav class="mobile-dock" aria-label="Navigasi seluler">
        <a href="#/" class="mobile-dock-btn ${activeRoute === '/' ? 'is-active' : ''}">
          ${ICONS.home}<span>Beranda</span>
        </a>
        <a href="#/kedai" class="mobile-dock-btn ${activeRoute.startsWith('/kedai') || activeRoute.startsWith('/venue') || activeRoute.startsWith('/store') ? 'is-active' : ''}">
          ${ICONS.store}<span>Kedai</span>
        </a>
        ${
          cartCount > 0
            ? `<a href="#/checkout" class="mobile-dock-btn ${activeRoute === '/checkout' ? 'is-active' : ''}">
                ${ICONS.cart}<span>Tas (${cartCount})</span>
              </a>`
            : ''
        }
        <a href="#/orders" class="mobile-dock-btn ${activeRoute === '/orders' ? 'is-active' : ''}">
          ${ICONS.receipt}<span>Pesanan</span>
        </a>
        <a href="${profile ? '#/account' : '#/login'}" class="mobile-dock-btn ${activeRoute === '/account' || (!profile && (activeRoute === '/login' || activeRoute === '/register')) ? 'is-active' : ''}">
          ${ICONS.user}
          <span>${profile ? 'Akun' : 'Masuk'}</span>
        </a>
      </nav>
    </div>
  `;
}

export function renderMerchantMobileDock(activeRoute, { isPublic = true, pendingCount = 0 } = {}) {
  return `
    <nav class="mobile-dock" aria-label="Navigasi toko seluler">
      <a href="#/owner/dashboard" class="mobile-dock-btn ${activeRoute === '/owner/dashboard' ? 'is-active' : ''}">
        ${ICONS.home}<span>Ringkas</span>
      </a>
      <a href="#/owner/products" class="mobile-dock-btn ${activeRoute === '/owner/products' ? 'is-active' : ''}">
        ${ICONS.box}<span>Menu</span>
      </a>
      ${
        isPublic
          ? `<a href="#/owner/orders" class="mobile-dock-btn ${activeRoute === '/owner/orders' ? 'is-active' : ''}">
              ${ICONS.receipt}<span>Pesanan${pendingCount > 0 ? ` (${pendingCount})` : ''}</span>
            </a>`
          : `<a href="#/owner/simulation" class="mobile-dock-btn ${activeRoute === '/owner/simulation' ? 'is-active' : ''}">
              ${ICONS.sliders}<span>Simulasi</span>
            </a>`
      }
      <a href="#/owner/reports" class="mobile-dock-btn ${activeRoute === '/owner/reports' ? 'is-active' : ''}">
        ${ICONS.chart}<span>Laporan</span>
      </a>
      <a href="#/account" class="mobile-dock-btn ${activeRoute === '/account' ? 'is-active' : ''}">
        ${ICONS.user}<span>Akun</span>
      </a>
    </nav>
  `;
}

export function renderAdminMobileDock(activeTab = 'verification', pendingCount = 0) {
  return `
    <nav class="mobile-dock" aria-label="Navigasi admin seluler">
      <button type="button" class="mobile-dock-btn ${activeTab === 'verification' ? 'is-active' : ''}" data-action="admin-tab" data-tab="verification">
        ${ICONS.shield}<span>Verifikasi${pendingCount > 0 ? ` (${pendingCount})` : ''}</span>
      </button>
      <button type="button" class="mobile-dock-btn ${activeTab === 'reviews' ? 'is-active' : ''}" data-action="admin-tab" data-tab="reviews">
        ${ICONS.starFilled}<span>Ulasan</span>
      </button>
      <button type="button" class="mobile-dock-btn ${activeTab === 'stores' ? 'is-active' : ''}" data-action="admin-tab" data-tab="stores">
        ${ICONS.store}<span>Toko</span>
      </button>
      <button type="button" class="mobile-dock-btn ${activeTab === 'venues' ? 'is-active' : ''}" data-action="admin-tab" data-tab="venues">
        ${ICONS.mapPin}<span>Pujasera</span>
      </button>
      <a href="#/account" class="mobile-dock-btn">
        ${ICONS.user}<span>Akun</span>
      </a>
    </nav>
  `;
}

/**
 * Collectible Store Card with bold-ink cartoon food illustration fallback & staggered reveal
 */
export function renderCollectibleStoreCard(store, { compact = false } = {}) {
  const openNow = typeof store.isOpenNow === 'boolean' ? store.isOpenNow : isStoreOpenNow(store.jam_buka);
  const typeCode = CATEGORY_CARD_CODES[store.kategori] || 'KULINER';
  const catLabel = CATEGORY_LABELS[store.kategori] || 'Kuliner';
  const dexCode = getStoreDexCode(store);
  const numericRating = Number(store.rating_avg || 0);
  const ratingText = store.rating_count > 0 ? numericRating.toFixed(1).replace('.', ',') : 'Baru';
  const hoursLabel = getTodayHoursLabel(store.jam_buka);
  const activeModes = ['pre_order', 'dine_in', 'take_away'].filter((m) => store.metode_aktif?.[m]);

  return `
    <article
      class="collectible-card reveal-card ${compact ? 'is-compact' : ''}"
      data-cat="${escapeHtml(store.kategori)}"
      data-nav="#/store/${escapeHtml(store.slug)}"
      tabindex="0"
      role="link"
      aria-label="Buka toko ${escapeHtml(store.nama)}"
    >
      <div class="cc-top-row">
        <span class="cc-dex-code">${escapeHtml(dexCode)} &middot; ${escapeHtml(typeCode)}</span>
        <span class="badge ${openNow ? 'badge-ok' : 'badge-err'}">${openNow ? 'Buka' : 'Tutup'}</span>
      </div>

      <div class="cc-art-frame ${store.foto_url ? '' : 'manga-screentone-soft'}">
        ${
          store.foto_url
            ? `<img src="${escapeHtml(store.foto_url)}" alt="Foto ${escapeHtml(store.nama)}" class="cc-banner-img" loading="lazy" />`
            : `<div class="stage-food-float">${getFoodArtForCategory(store.kategori, store.nama)}</div>`
        }
        <div class="cc-logo-monogram">${renderAssetLogo(store)}</div>
      </div>

      <div class="cc-body">
        <div class="cc-title-row">
          <h3 class="cc-store-name">${escapeHtml(store.nama)}</h3>
          <span class="cc-rating" aria-label="Rating ${escapeHtml(ratingText)}">★ ${escapeHtml(ratingText)}</span>
        </div>
        <div class="cc-meta-line">
          ${escapeHtml(catLabel)} &middot; ${escapeHtml(store.venue ? store.venue.nama : `Area ${store.area}`)}
        </div>
      </div>

      <div class="cc-footer">
        <div class="cc-mode-pills">
          ${activeModes
            .slice(0, compact ? 2 : 3)
            .map(
              (m) =>
                `<span class="cc-mode-tag ${m === 'pre_order' ? 'is-preorder' : ''}">${escapeHtml(
                  SERVICE_MODE_LABELS[m]
                )}</span>`
            )
            .join('')}
        </div>
        <span class="mono-code text-soft" style="font-size:0.74rem;">${escapeHtml(hoursLabel)}</span>
      </div>
    </article>
  `;
}

export function renderVenueCard(venue) {
  return `
    <article class="venue-card reveal-card" data-nav="#/venue/${escapeHtml(venue.slug)}" tabindex="0" role="link">
      <div class="venue-badge-logo">${venue.logo_url ? `<img src="${escapeHtml(venue.logo_url)}" alt="${escapeHtml(venue.nama)}" loading="lazy" />` : 'FC'}</div>
      <div class="stack-sm" style="gap:5px;min-width:0;flex:1;">
        <div class="row-between" style="gap:8px;">
          <h3 style="font-size:1.05rem;color:var(--ink);">${escapeHtml(venue.nama)}</h3>
          <span class="badge badge-warn">Meja bersama</span>
        </div>
        <div class="text-muted" style="font-size:0.875rem;">
          ${escapeHtml(venue.area)} &bull; ${venue.storeCount ?? 0} kedai &bull; ${venue.tableCount ?? 0} meja
        </div>
      </div>
    </article>
  `;
}

/**
 * Collectible-Style Food Menu Card:
 * Pastel top visual showcase + circular (+) + popularity/stock badge + crisp bottom white details
 */
export function renderProductMenuCard(product, { cartQty = 0, storeOpen = true, index = 0 } = {}) {
  const soldOut = product.stok <= 0;
  const lowStock = !soldOut && product.stok <= (product.ambang_stok ?? 5);
  const hue = Math.abs(index) % 4;
  const itemNo = `#${String(index + 1).padStart(2, '0')}`;

  const renderDesktopAction = () => {
    if (soldOut) return `<button type="button" class="menu-plus-btn" disabled title="Habis">&times;</button>`;
    if (!storeOpen) return `<button type="button" class="menu-plus-btn" disabled title="Toko tutup">+</button>`;
    if (cartQty > 0) {
      return `
        <div class="qty-control">
          <button type="button" class="qty-btn" data-action="menu-qty" data-product-id="${escapeHtml(product.id)}" data-delta="-1" aria-label="Kurangi">-</button>
          <strong class="mono-code" style="min-width:18px;text-align:center;font-size:0.84rem;">${cartQty}</strong>
          <button type="button" class="qty-btn" data-action="menu-qty" data-product-id="${escapeHtml(product.id)}" data-delta="1" aria-label="Tambah">+</button>
        </div>
      `;
    }
    return `<button type="button" class="menu-plus-btn" data-action="add-to-cart" data-product-id="${escapeHtml(product.id)}" aria-label="Tambah ${escapeHtml(product.nama)}">+</button>`;
  };

  return `
    <article class="menu-card reveal-card ${soldOut ? 'is-soldout' : ''}" data-hue="${hue}">
      <div class="menu-photo-zone">
        <div class="menu-corner-action">${renderDesktopAction()}</div>
        <div class="menu-corner-badge">
          <span class="badge" style="background:var(--paper-card);color:var(--ink);">${itemNo} &bull; ${escapeHtml(product.kategori)}</span>
        </div>
        ${
          product.foto_url
            ? `<img src="${escapeHtml(product.foto_url)}" alt="${escapeHtml(product.nama)}" loading="lazy" />`
            : `<div class="stage-food-float">${getFoodArtForCategory('', product.nama)}</div>`
        }
      </div>

      <div class="menu-info-zone">
        <h3 class="menu-name">${escapeHtml(product.nama)}</h3>
        <div class="menu-price-row">
          <span class="menu-price-text">${formatRupiah(product.harga)}</span>
          ${
            soldOut
              ? `<span class="badge badge-err">Habis</span>`
              : lowStock
              ? `<span class="badge badge-warn">Sisa ${product.stok}</span>`
              : `<span class="text-soft" style="font-size:0.78rem;">Stok ${product.stok}</span>`
          }
        </div>
      </div>

      <div class="menu-mobile-action">
        ${renderDesktopAction()}
      </div>
    </article>
  `;
}

// ==========================================================================
// PURE-SVG CHARTS (Red + Amber + Mint Neo-Brutalist Palette)
// ==========================================================================

export function renderOnlineVsPosChart(series, { stacked = false } = {}) {
  if (!series || series.length === 0) {
    return `<p class="text-muted" style="font-size:0.875rem;">Belum ada transaksi selesai dan lunas pada periode ini.</p>`;
  }

  const W = 540;
  const H = 210;
  const padL = 16;
  const padR = 16;
  const padT = 18;
  const padB = 34;
  const plotW = W - padL - padR;
  const plotH = H - padT - padB;

  const maxVal = Math.max(
    10000,
    ...series.map((d) => (stacked ? d.online + d.pos : Math.max(d.online, d.pos)))
  );
  const colW = plotW / series.length;

  const bars = series
    .map((d, i) => {
      const cx = padL + i * colW + colW / 2;
      if (stacked) {
        const totalH = ((d.online + d.pos) / maxVal) * plotH;
        const posH = (d.pos / maxVal) * plotH;
        const onH = Math.max(0, totalH - posH);
        const bw = Math.min(34, colW * 0.56);
        const yPos = padT + plotH - posH;
        const yOn = yPos - onH;
        return `
          <g>
            <title>${escapeHtml(d.label)}: Online ${formatRupiah(d.online)}, Kasir ${formatRupiah(d.pos)}</title>
            <rect class="chart-bar-anim" style="animation-delay:${(i * 0.05).toFixed(2)}s;" x="${cx - bw / 2}" y="${yPos}" width="${bw}" height="${Math.max(0, posH)}" rx="3" fill="#F7B917" stroke="#141414" stroke-width="1.5"/>
            <rect class="chart-bar-anim" style="animation-delay:${(i * 0.05 + 0.04).toFixed(2)}s;" x="${cx - bw / 2}" y="${yOn}" width="${bw}" height="${Math.max(0, onH)}" rx="3" fill="#DF1E1A" stroke="#141414" stroke-width="1.5"/>
            <text x="${cx}" y="${H - 10}" text-anchor="middle" font-size="11" font-weight="700" fill="#141414">${escapeHtml(d.label)}</text>
          </g>
        `;
      }

      const bw = Math.min(18, colW * 0.28);
      const onH = (d.online / maxVal) * plotH;
      const posH = (d.pos / maxVal) * plotH;
      return `
        <g>
          <title>${escapeHtml(d.label)}: Online ${formatRupiah(d.online)}, Kasir ${formatRupiah(d.pos)}</title>
          <rect class="chart-bar-anim" style="animation-delay:${(i * 0.05).toFixed(2)}s;" x="${cx - bw - 2}" y="${padT + plotH - onH}" width="${bw}" height="${Math.max(3, onH)}" rx="3" fill="#DF1E1A" stroke="#141414" stroke-width="1.4"/>
          <rect class="chart-bar-anim" style="animation-delay:${(i * 0.05 + 0.04).toFixed(2)}s;" x="${cx + 2}" y="${padT + plotH - posH}" width="${bw}" height="${Math.max(3, posH)}" rx="3" fill="#F7B917" stroke="#141414" stroke-width="1.4"/>
          <text x="${cx}" y="${H - 10}" text-anchor="middle" font-size="11" font-weight="700" fill="#141414">${escapeHtml(d.label)}</text>
        </g>
      `;
    })
    .join('');

  return `
    <div class="chart-box">
      <svg viewBox="0 0 ${W} ${H}" class="chart-svg" role="img" aria-label="Grafik penjualan Online dan Kasir">
        <line x1="${padL}" y1="${padT + plotH}" x2="${W - padR}" y2="${padT + plotH}" stroke="#141414" stroke-width="2"/>
        ${bars}
      </svg>
    </div>
  `;
}

export function renderHourlyChart(buckets) {
  const W = 420;
  const H = 190;
  const padL = 12;
  const padR = 12;
  const padT = 16;
  const padB = 30;
  const plotW = W - padL - padR;
  const plotH = H - padT - padB;
  const maxCount = Math.max(1, ...buckets.map((b) => b.count));
  const colW = plotW / buckets.length;

  const bars = buckets
    .map((b, i) => {
      const bw = Math.min(20, colW * 0.65);
      const x = padL + i * colW + (colW - bw) / 2;
      const bh = (b.count / maxCount) * plotH;
      const isPeak = b.count > 0 && b.count >= maxCount * 0.75;
      return `
        <g>
          <title>Jam ${b.hour}:00 — ${b.count} transaksi</title>
          <rect class="chart-bar-anim" style="animation-delay:${(i * 0.04).toFixed(2)}s;" x="${x}" y="${padT + plotH - bh}" width="${bw}" height="${Math.max(4, bh)}" rx="3" fill="${isPeak ? '#DF1E1A' : '#5EC3EC'}" stroke="#141414" stroke-width="1.4"/>
          <text x="${x + bw / 2}" y="${H - 8}" text-anchor="middle" font-size="10" font-weight="700" fill="#141414">${b.hour}</text>
        </g>
      `;
    })
    .join('');

  return `
    <div class="chart-box">
      <svg viewBox="0 0 ${W} ${H}" class="chart-svg" role="img" aria-label="Grafik jam ramai transaksi">
        <line x1="${padL}" y1="${padT + plotH}" x2="${W - padR}" y2="${padT + plotH}" stroke="#141414" stroke-width="2"/>
        ${bars}
      </svg>
    </div>
  `;
}

export function renderSensitivityChart(points) {
  const W = 500;
  const H = 190;
  const padL = 18;
  const padR = 18;
  const padT = 28;
  const padB = 34;
  const plotW = W - padL - padR;
  const plotH = H - padT - padB;
  const maxP = Math.max(10000, ...points.map((p) => Math.max(0, p.profit)));
  const colW = plotW / points.length;

  const bars = points
    .map((p, i) => {
      const bw = Math.min(44, colW * 0.54);
      const x = padL + i * colW + (colW - bw) / 2;
      const bh = Math.max(4, (Math.max(0, p.profit) / maxP) * plotH);
      const y = padT + plotH - bh;
      const fill = p.isSelected ? '#DF1E1A' : '#59CCA3';
      return `
        <g>
          <text x="${x + bw / 2}" y="${y - 6}" text-anchor="middle" font-size="11" font-weight="700" fill="#141414">${escapeHtml(formatShortRupiah(p.profit))}</text>
          <rect class="chart-bar-anim" style="animation-delay:${(i * 0.06).toFixed(2)}s;" x="${x}" y="${y}" width="${bw}" height="${bh}" rx="4" fill="${fill}" stroke="#141414" stroke-width="1.6"/>
          <text x="${x + bw / 2}" y="${H - 10}" text-anchor="middle" font-size="11" font-weight="${p.isSelected ? '800' : '600'}" fill="#141414">${escapeHtml(formatShortRupiah(p.price))}</text>
        </g>
      `;
    })
    .join('');

  return `
    <div class="chart-box">
      <svg viewBox="0 0 ${W} ${H}" class="chart-svg" role="img" aria-label="Sensitivitas laba harian terhadap harga">
        <line x1="${padL}" y1="${padT + plotH}" x2="${W - padR}" y2="${padT + plotH}" stroke="#141414" stroke-width="2"/>
        ${bars}
      </svg>
    </div>
  `;
}
