/**
 * pages/storeDetailPage.js — Store Detail, Menu & Reviews (/store/:slug)
 */

import { ICONS, renderStars } from '../icons.js';
import { CARTOON_SCENES, SECTION_ART, getFoodArtForCategory } from '../foodArt.js';
import { getState } from '../state.js';
import {
  fetchStoreDetail,
  getCurrentProfile,
  getStorePaymentInfo,
  isStoreFavorited,
  storeUsesTables,
} from '../services/apiAdapter.js';
import {
  PAYMENT_METHOD_LABELS,
  escapeHtml,
  formatDateTimeId,
  formatRupiah,
  getTodayHoursLabel,
} from '../utils.js';
import { renderAssetLogo, renderProductMenuCard, renderStoreBannerVisual } from '../components/cards.js';
import { renderEmptyState } from '../components/feedback.js';
import { renderPublicShell } from '../components/shell.js';

export function renderStoreDetailPage(slug, { tab = 'menu', menuCat = 'all' } = {}) {
  const detail = fetchStoreDetail(slug);
  if (!detail || detail.store.mode_toko !== 'public' || detail.store.status_verifikasi !== 'approved') {
    return renderPublicShell(
      `/store/${slug}`,
      `<div class="container page-section">${renderEmptyState({
        title: 'Toko tidak tersedia di marketplace',
        description: 'Toko mungkin sedang dalam mode Private POS atau menunggu persetujuan admin.',
        ctaLabel: 'Lihat Kedai Lain',
        ctaHref: '#/kedai',
      })}</div>`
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
              ${
                Number(store.rating_count || 0) > 0
                  ? `${renderStars(store.rating_avg || 0)} <strong>${Number(store.rating_avg || 0).toFixed(1).replace('.', ',')} (${store.rating_count} ulasan)</strong>`
                  : `<span class="badge badge-muted">Belum ada ulasan</span>`
              }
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
              : renderEmptyState({
                  title: 'Belum ada ulasan tertulis',
                  description: 'Jadilah pembeli pertama yang mengulas kedai ini setelah pesanan selesai.',
                  artHtml: SECTION_ART.trophyStars,
                })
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
                  ? `Berlokasi di ${escapeHtml(store.venue.nama)} — pemesanan dine-in tanpa nomor meja per kedai, dipanggil atas nama pemesan.`
                  : storeUsesTables(store)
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
            <h2 class="font-display" style="font-size:var(--text-page);">Daftar Menu</h2>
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

          ${
            visibleProducts.length > 0
              ? `<div class="menu-grid">
                  ${visibleProducts
                    .map((p, idx) => {
                      const qty = cartItems.find((ci) => ci.productId === p.id)?.qty || 0;
                      return renderProductMenuCard(p, { cartQty: qty, storeOpen: openNow, index: idx, storeSlug: store.slug });
                    })
                    .join('')}
                </div>`
              : renderEmptyState({
                  title: 'Belum ada menu pada kategori ini',
                  description: 'Pilih kategori lain atau lihat seluruh menu yang tersedia di kedai ini.',
                  artHtml: getFoodArtForCategory(store.kategori, ''),
                })
          }
        </div>
      `;

  const html = `
    <div class="container page-section stack-xl">
      <section class="storefront-hero">
        <div class="storefront-banner">
          ${renderStoreBannerVisual(store, { showMeta: false })}
          <div style="position:absolute;top:14px;right:14px;z-index:3;" class="row-wrap">
            <button
              type="button"
              class="like-pill-btn is-lg ${isStoreFavorited(store.id) ? 'is-liked' : ''}"
              data-action="toggle-like"
              data-store-id="${escapeHtml(store.id)}"
              aria-pressed="${isStoreFavorited(store.id) ? 'true' : 'false'}"
              aria-label="Sukai ${escapeHtml(store.nama)}"
            >
              ${isStoreFavorited(store.id) ? ICONS.heartFilled : ICONS.heart}
              <span>${isStoreFavorited(store.id) ? 'Disukai' : 'Suka'}</span>
            </button>
            <button type="button" class="btn btn-sm btn-outline" data-action="share-store" data-store-id="${escapeHtml(store.id)}">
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
                  <span>${
                    Number(store.rating_count || 0) > 0
                      ? `★ ${Number(store.rating_avg || 0).toFixed(1).replace('.', ',')} (${store.rating_count} ulasan)`
                      : 'Belum ada ulasan'
                  }</span>
                  <span>&bull; Area: ${escapeHtml(store.area)}</span>
                  <span>&bull; ${escapeHtml(getTodayHoursLabel(store.jam_buka))}</span>
                </div>
                ${
                  store.venue
                    ? `<a href="#/venue/${escapeHtml(store.venue.slug)}" class="text-cobalt" style="font-size:0.88rem;font-weight:700;">
                        Berlokasi di ${escapeHtml(store.venue.nama)} &rarr;
                      </a>`
                    : ''
                }
              </div>
            </div>

            <a href="${escapeHtml(store.maps_url)}" target="_blank" rel="noopener noreferrer" class="btn btn-outline">
              ${ICONS.mapPin} <span>Petunjuk arah (Maps)</span>
            </a>
            <div class="section-art-emblem hide-xs" style="padding:5px 8px;">${SECTION_ART.storeWelcome}</div>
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
                <div class="paper-well stack-sm" style="text-align:center;padding:20px 14px;align-items:center;">
                  <div style="width:110px;">${CARTOON_SCENES.cartBag}</div>
                  <p class="text-muted" style="font-size:0.88rem;">Ketuk + pada menu untuk mulai memesan.</p>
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
