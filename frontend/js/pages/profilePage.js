/**
 * pages/profilePage.js — Customer & Account Profile Settings (/account)
 */

import { ICONS } from '../icons.js';
import { CARTOON_SCENES, FOOD_ART } from '../foodArt.js';
import { getState, getTheme } from '../state.js';
import {
  fetchMyOrders,
  fetchNotifications,
  fetchStoreOrders,
  getCurrentProfile,
  getFavoriteStoreIds,
} from '../services/apiAdapter.js';
import { renderPublicShell } from '../components/shell.js';
import { escapeHtml, getInitials } from '../utils.js';

export function renderProfilePage() {
  const state = getState();
  const profile = getCurrentProfile();

  if (!profile) {
    return renderPublicShell(
      '/account',
      `<div class="container page-section stack-lg">
        <div class="paper-panel paper-panel-accent-red stack-md" style="max-width:600px;margin:auto;text-align:center;padding:34px;">
          <div style="margin:auto;max-width:170px;">${CARTOON_SCENES.profileFoodie}</div>
          <span class="manga-chapter-kicker" style="margin:auto;"><span class="manga-chapter-num">AKUN</span> PUSAT PROFIL FINDINEER</span>
          <h1 class="font-display" style="font-size:1.6rem;">Masuk untuk mengelola akunmu</h1>
          <p class="text-muted">Jelajah kedai dan tambah ke keranjang bisa dilakukan tanpa akun. Masuk dengan nomor WhatsApp untuk melihat profil, pesanan aktif, atau mengelola toko UMKM.</p>
          <div class="row-wrap" style="justify-content:center;">
            <a href="#/login?redirect=/account" class="btn btn-primary btn-lg">Masuk Sekarang</a>
            <a href="#/register?redirect=/account" class="btn btn-yellow btn-lg">Daftar Akun Baru</a>
          </div>
          <div class="paper-well stack-sm" data-demo-only style="text-align:left;">
            <strong style="font-size:0.84rem;">Coba Instan Akun Demo:</strong>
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
  const favCount = getFavoriteStoreIds().length;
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
                  <p class="text-muted" style="font-size:0.86rem;">Pantau Kanban pesanan online, laba HPP real-time, dan simulasi proyeksi bisnis.</p>
                </div>
                <div class="row-wrap">
                  <a href="#/owner/orders" class="btn btn-sm btn-outline" style="flex:1;">Pesanan Masuk</a>
                  <a href="#/owner/simulation" class="btn btn-sm btn-outline" style="flex:1;">Simulasi Bisnis</a>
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
            <span class="badge badge-muted" style="align-self:flex-start;">ADMIN</span>
            <h3 class="font-display" style="font-size:1.14rem;">Verifikasi &amp; Pujasera</h3>
            <p class="text-muted" style="font-size:0.86rem;">Kelola persetujuan toko, ulasan, dan foodcourt.</p>
          </div>
          <a href="#/admin/stores" class="btn btn-primary btn-block">${ICONS.shield} Buka Admin Platform</a>
        </div>
        <div class="account-role-card reveal-card">
          <div class="stack-sm">
            <span class="badge badge-ok" style="align-self:flex-start;">ETALASE</span>
            <h3 class="font-display" style="font-size:1.14rem;">Marketplace &amp; Kedai</h3>
            <p class="text-muted" style="font-size:0.86rem;">Lihat katalog toko yang tayang ke pelanggan.</p>
          </div>
          <a href="#/kedai" class="btn btn-outline btn-block">${ICONS.store} Jelajahi Kedai</a>
        </div>
      `
      : `
        <div class="paper-panel" style="display:flex;align-items:center;justify-content:space-between;gap:20px;flex-wrap:wrap;padding:22px 24px;">
          <div style="display:flex;align-items:center;gap:16px;flex:1;min-width:240px;">
            <div style="width:68px;height:68px;border-radius:var(--radius-md);background:var(--butter);border:var(--border-subtle);display:grid;place-items:center;flex-shrink:0;overflow:hidden;">
              <div style="transform:scale(0.65);">${FOOD_ART.main}</div>
            </div>
            <div class="stack-sm" style="gap:4px;">
              <strong style="font-size:1.05rem;">${activeOrdersCount} Pesanan Aktif &bull; ${myOrders.length} Total Pesanan</strong>
              <span class="text-muted" style="font-size:0.86rem;">
                ${cartCount > 0 ? `Tas berisi ${cartCount} menu dari ${escapeHtml(state.cart.storeName)}.` : 'Jelajahi kedai dan pantau antrean pesananmu secara langsung.'}
              </span>
            </div>
          </div>
          <div class="row-wrap">
            <a href="#/orders" class="btn btn-primary">${ICONS.receipt} Pesanan Saya</a>
            <a href="${cartCount > 0 ? '#/checkout' : '#/kedai'}" class="btn btn-yellow">
              ${cartCount > 0 ? `${ICONS.cart} Lanjut Checkout (${cartCount})` : `${ICONS.store} Jelajah Kedai`}
            </a>
          </div>
        </div>
      `;

  const html = `
    <section class="page-hero-red">
      <div class="container">
        <div class="page-hero-grid">
          <div class="row-wrap" style="gap:18px;align-items:center;">
            <div class="account-avatar">${escapeHtml(getInitials(profile.nama))}</div>
            <div class="stack-sm" style="gap:6px;">
              <span class="badge badge-warn" style="align-self:flex-start;">${escapeHtml(roleLabel)}</span>
              <h1 class="font-display" style="font-size:clamp(1.45rem,3vw,2.1rem);color:var(--on-hero-text);line-height:1.12;">${escapeHtml(profile.nama)}</h1>
              <div class="mono-code" style="font-size:0.84rem;color:var(--on-hero-sub);">WhatsApp: ${escapeHtml(profile.no_wa)}</div>
              <div class="row-wrap" style="padding-top:4px;gap:8px;">
                <button type="button" class="btn btn-sm btn-surface-white" data-action="open-notifications">
                  ${ICONS.bell} Notifikasi ${unreadCount > 0 ? `<span class="badge badge-warn">${unreadCount}</span>` : ''}
                </button>
                <button type="button" class="btn btn-sm btn-hero-ghost" data-action="logout">Keluar</button>
              </div>
            </div>
          </div>

          <div class="page-hero-art-box">
            ${CARTOON_SCENES.profileFoodie}
          </div>
        </div>
      </div>
    </section>

    <div class="container page-section stack-lg">

      <section class="stack-sm">
        <h2 class="font-display" style="font-size:var(--text-section);">Akses Akun</h2>
        ${profile.role === 'customer' ? roleWorkspaceCards : `<div class="account-grid">${roleWorkspaceCards}</div>`}
      </section>

      <div class="merchant-2col" style="margin-top:4px;">
        <div class="paper-panel stack-md">
          <div class="row-between">
            <h2 class="font-display" style="font-size:1.15rem;">Profil &amp; Pengaturan</h2>
            ${favCount > 0 ? `<span class="badge badge-muted">${favCount} Kedai Disukai</span>` : ''}
          </div>

          <div class="pref-list">
            <form id="profile-update-form" class="pref-row" style="display:block;">
              <div class="field">
                <label class="field-label" for="prof-nama">Nama Tampilan</label>
                <div class="row-wrap">
                  <input id="prof-nama" name="nama" class="input" style="flex:1;" value="${escapeHtml(profile.nama)}" required />
                  <button type="submit" class="btn btn-sm btn-primary">Simpan Nama</button>
                </div>
                <span class="field-hint">Digunakan pada pesanan, ulasan, dan kedai.</span>
              </div>
            </form>

            <div class="pref-row">
              <div>
                <strong>Tampilan Tema</strong>
                <div class="text-muted" style="font-size:0.82rem;">Pilih Mode Terang (Krem) atau Mode Gelap.</div>
              </div>
              <button type="button" class="btn btn-sm btn-outline" data-action="toggle-theme">
                ${getTheme() === 'dark' ? `${ICONS.sun} Mode Terang` : `${ICONS.moon} Mode Gelap`}
              </button>
            </div>

            <div class="pref-row">
              <div>
                <strong>Suara Antrean &amp; Checkout</strong>
                <div class="text-muted" style="font-size:0.82rem;">Penanda suara saat pesanan dibuat atau dikonfirmasi.</div>
              </div>
              <button type="button" class="btn btn-sm ${state.soundEnabled ? 'btn-ok' : 'btn-outline'}" data-action="toggle-sound">
                ${state.soundEnabled ? 'Aktif' : 'Nonaktif'}
              </button>
            </div>

            <div class="pref-row">
              <div>
                <strong>Notifikasi Browser / Push</strong>
                <div class="text-muted" style="font-size:0.82rem;">Pembaruan status antrean secara langsung.</div>
              </div>
              <button type="button" class="btn btn-sm ${state.pushEnabled ? 'btn-ok' : 'btn-yellow'}" data-action="enable-push">
                ${state.pushEnabled ? 'Aktif' : 'Aktifkan'}
              </button>
            </div>
          </div>
        </div>

        <div class="paper-panel stack-md" data-demo-only style="background:var(--sand);">
          <div class="row-between">
            <h2 class="font-display" style="font-size:1.15rem;">Beralih Akun Demo</h2>
            ${state.authTransitioning ? `<span class="spinner-dot"></span>` : ''}
          </div>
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
          <div style="border-top:1px solid var(--sand-line);padding-top:12px;" class="row-between">
            <span class="text-soft" style="font-size:0.8rem;">Ingin kembali ke kondisi awal demo?</span>
            <button type="button" class="btn btn-sm btn-danger-outline" data-action="reset-demo-data">Reset Data</button>
          </div>
        </div>
      </div>
    </div>
  `;

  return renderPublicShell('/account', html);
}
