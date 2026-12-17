/**
 * components/shell.js — Navigation Shells for Customer/Public, Merchant, and Admin.
 */

import { ICONS } from '../icons.js';
import { getState, getTheme } from '../state.js';
import { fetchNotifications, fetchStoreOrders, getCurrentProfile } from '../services/apiAdapter.js';
import { escapeHtml } from '../utils.js';

export function renderThemeToggleBtn({ darkSurface = false } = {}) {
  const isDark = getTheme() === 'dark';
  const label = isDark ? 'Beralih ke Mode Terang' : 'Beralih ke Mode Gelap';
  const variant = darkSurface ? 'btn-hero-ghost' : 'btn-outline';
  return `
    <button
      type="button"
      class="btn btn-sm ${variant} theme-toggle-btn"
      data-action="toggle-theme"
      aria-label="${label}"
      title="${label}"
      aria-pressed="${isDark ? 'true' : 'false'}"
    >
      ${isDark ? ICONS.sun : ICONS.moon}
    </button>
  `;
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
            <span class="brand-mark brand-mark-image"><img src="./assets/images/brand-logo.png" alt="" /></span>
            <span>FINDINEER</span>
          </a>

          <nav class="header-nav" aria-label="Navigasi utama">
            <a href="#/" class="header-nav-link ${activeRoute === '/' ? 'is-active' : ''}">Beranda</a>
            <a href="#/kedai" class="header-nav-link ${activeRoute.startsWith('/kedai') || activeRoute.startsWith('/venue') || activeRoute.startsWith('/store') ? 'is-active' : ''}">Kedai &amp; Foodcourt</a>
            <a href="#/?section=cara-kerja" class="header-nav-link" data-scroll-how="1">Cara Kerja</a>
            ${profile?.role === 'customer' || !profile ? `<a href="#/orders" class="header-nav-link ${activeRoute === '/orders' ? 'is-active' : ''}">Pesanan Saya</a>` : ''}
          </nav>

          <div class="header-actions">
            ${renderThemeToggleBtn()}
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
          <div class="footer-brand-col">
            <div class="row-wrap" style="gap:10px;">
              <span class="brand-mark">${ICONS.brand}</span>
              <strong class="font-display" style="font-size:1.15rem;color:var(--on-rail-text);">FINDINEER</strong>
            </div>
            <p class="footer-brand-desc">
              Find. Dine. Pioneer. Kuliner UMKM lokal &amp; kasir POS tanpa kurir.
            </p>
          </div>

          <div class="stack-sm" style="gap:6px;">
            <strong style="font-size:0.88rem;color:var(--butter);">Pelanggan</strong>
            <div class="footer-links">
              <a href="#/kedai">Jelajahi Kedai</a>
              <a href="#/venue/foodcourt-pesisir-plaza">Foodcourt</a>
              <a href="#/orders">Pesanan Saya</a>
              <a href="#/register">Daftar</a>
            </div>
          </div>

          <div class="stack-sm" data-demo-only style="gap:6px;">
            <strong style="font-size:0.88rem;color:var(--butter);">UMKM &amp; Demo</strong>
            <div class="footer-links">
              <a href="#/register?role=owner">Daftarkan Toko</a>
              <a href="#/login">Masuk Pemilik / Admin</a>
              <a href="#/" data-action="open-demo-switcher">Ganti Akun Demo</a>
              <a href="#/" data-action="reset-demo-data">Reset Simulasi</a>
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
                ${ICONS.cart}<span>Tas</span><span class="mobile-dock-badge">${cartCount}</span>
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
  const isMoreActive =
    activeRoute === '/owner/reports' ||
    activeRoute === '/owner/settings' ||
    activeRoute === '/owner/setup';

  return `
    <nav class="mobile-dock" aria-label="Navigasi toko seluler">
      <a href="#/owner/dashboard" class="mobile-dock-btn ${activeRoute === '/owner/dashboard' ? 'is-active' : ''}">
        ${ICONS.home}<span>Ringkas</span>
      </a>
      <a href="#/owner/products" class="mobile-dock-btn ${activeRoute === '/owner/products' ? 'is-active' : ''}">
        ${ICONS.box}<span>Produk</span>
      </a>
      <a href="#/owner/orders" class="mobile-dock-btn ${activeRoute === '/owner/orders' ? 'is-active' : ''}">
        ${ICONS.receipt}<span>Pesanan</span>
        ${pendingCount > 0 ? `<span class="mobile-dock-badge">${pendingCount}</span>` : ''}
      </a>
      <a href="#/owner/simulation" class="mobile-dock-btn ${activeRoute === '/owner/simulation' ? 'is-active' : ''}">
        ${ICONS.sliders}<span>Simulasi</span>
      </a>
      <button type="button" class="mobile-dock-btn ${isMoreActive ? 'is-active' : ''}" data-action="open-merchant-more" data-public="${isPublic ? '1' : '0'}">
        ${ICONS.apps}<span>Lainnya</span>
      </button>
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

export function renderMerchantShell(activePath, title, bodyHtml) {
  const profile = getCurrentProfile();
  if (!profile || profile.role !== 'owner' || !profile.store) return '';
  const store = profile.store;
  const orders = fetchStoreOrders(store.id);
  const newOrderCount = orders.filter((o) => o.status_pesanan === 'placed').length;
  const unreadNotifs = fetchNotifications().filter((n) => !n.sudah_dibaca).length;

  let statusBanner = '';
  if (store.mode_toko === 'public' && store.status_verifikasi === 'pending') {
    statusBanner = `
      <div class="notice-banner is-warn">
        <span><strong>Menunggu persetujuan admin.</strong> Menu, kasir POS, dan simulasi tetap bisa disiapkan sambil menunggu tayang.</span>
      </div>
    `;
  } else if (store.mode_toko === 'public' && store.status_verifikasi === 'rejected') {
    statusBanner = `
      <div class="notice-banner is-err">
        <div>
          <strong>Ditolak admin:</strong> ${escapeHtml(store.alasan_tolak || 'Periksa profil toko')}.
          <a href="#/owner/settings" class="text-cobalt" style="font-weight:700;margin-left:6px;">Perbarui &rarr;</a>
        </div>
      </div>
    `;
  }

  const navItems = [
    { href: '#/owner/dashboard', path: '/owner/dashboard', label: 'Ringkasan', shortLabel: 'Ringkasan', icon: ICONS.home },
    { href: '#/owner/products', path: '/owner/products', label: 'Produk & Stok', shortLabel: 'Produk', icon: ICONS.box },
    {
      href: '#/owner/orders',
      path: '/owner/orders',
      label: 'Pesanan masuk',
      shortLabel: 'Orders',
      icon: ICONS.receipt,
      badge: newOrderCount > 0 ? newOrderCount : null,
    },
    { href: '#/owner/reports', path: '/owner/reports', label: 'Laporan & Biaya', shortLabel: 'Laporan', icon: ICONS.chart },
    { href: '#/owner/simulation', path: '/owner/simulation', label: 'Simulasi bisnis', shortLabel: 'Simulasi', icon: ICONS.sliders },
    { href: '#/owner/settings', path: '/owner/settings', label: 'Pengaturan toko', shortLabel: 'Pengaturan', icon: ICONS.settings },
  ];

  return `
    <div class="merchant-shell">
      <aside class="merchant-sidebar">
        <div class="stack-md">
          <a href="#/" class="brand-link" style="color:var(--on-rail-text);">
            <span class="brand-mark brand-mark-image"><img src="./assets/images/brand-logo.png" alt="" /></span>
            <span>FINDINEER</span>
          </a>

          <div class="merchant-store-chip">
            <div style="font-weight:700;font-size:0.9rem;color:var(--on-rail-text);line-height:1.3;">${escapeHtml(store.nama)}</div>
            <div style="font-size:0.74rem;color:var(--on-rail-muted);margin-top:2px;">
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
          <button type="button" class="btn btn-yellow btn-block" data-action="open-pos-pin-modal">
            ${ICONS.cashier} <span>Mode Kasir (POS)</span>
          </button>
          <a href="#/kedai" class="merchant-nav-link" style="justify-content:center;font-size:0.8rem;">Lihat Marketplace &rarr;</a>
        </div>
      </aside>

      <div class="merchant-main">
        <header class="merchant-topbar">
          <div class="row-wrap" style="gap:10px;min-width:0;">
            <a href="#/" class="brand-mark mobile-only-btn" aria-label="FINDINEER Beranda">${ICONS.brand}</a>
            <h1 class="font-display merchant-topbar-title">${escapeHtml(title)}</h1>
          </div>

          <div class="row-wrap" style="gap:8px;">
            ${renderThemeToggleBtn()}
            ${
              store.mode_toko === 'public' && store.status_verifikasi === 'approved'
                ? `<button type="button" class="btn btn-sm btn-outline" data-action="share-store" data-store-id="${escapeHtml(store.id)}">${ICONS.share} <span class="hide-xs">Bagikan</span></button>`
                : ''
            }
            <button type="button" class="btn btn-sm btn-outline" data-action="open-notifications" aria-label="Notifikasi">
              ${ICONS.bell} ${unreadNotifs > 0 ? `<span class="badge badge-warn">${unreadNotifs}</span>` : ''}
            </button>
            <button type="button" class="btn btn-sm btn-outline" data-action="open-account-menu">
              ${ICONS.user} <span class="hide-xs">${escapeHtml(profile.nama.split(' ')[0])}</span>
            </button>
          </div>
        </header>

        <main class="merchant-content">
          ${statusBanner}
          ${bodyHtml}
        </main>
      </div>

      ${renderMerchantMobileDock(activePath, {
        isPublic: store.mode_toko === 'public',
        pendingCount: newOrderCount,
      })}
    </div>
  `;
}
