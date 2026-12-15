/**
 * components/cards.js — Reusable store, venue, dish, and menu cards with
 * intentional logo-based banner fallback and broken-image protection.
 */

import { ICONS } from '../icons.js';
import { getFoodArtForCategory } from '../foodArt.js';
import { getState } from '../state.js';
import { isStoreFavorited } from '../services/apiAdapter.js';
import {
  CATEGORY_CARD_CODES,
  CATEGORY_LABELS,
  SERVICE_MODE_LABELS,
  escapeHtml,
  formatRupiah,
  getInitials,
  getTodayHoursLabel,
  isStoreOpenNow,
  resolveMediaUrl,
} from '../utils.js';

export function renderAssetLogo(entity, cls = '') {
  const url = resolveMediaUrl(entity?.logo_url);
  const initials = escapeHtml(getInitials(entity?.nama || 'FN'));
  if (url) {
    return `
      <img src="${escapeHtml(url)}" alt="Logo ${escapeHtml(entity?.nama || '')}" class="${cls}" onerror="this.style.display='none';if(this.nextElementSibling)this.nextElementSibling.style.display='grid';" />
      <span style="display:none;place-items:center;width:100%;height:100%;">${initials}</span>
    `;
  }
  return `<span>${initials}</span>`;
}

/**
 * Store banner with intentional logo fallback when foto_url is absent or broken.
 */
export function renderStoreBannerVisual(store, { showMeta = false } = {}) {
  const bannerUrl = resolveMediaUrl(store?.foto_url);
  const catLabel = CATEGORY_LABELS[store?.kategori] || 'Kuliner UMKM';
  const fallbackHtml = `
    <div class="banner-logo-fallback">
      <div class="banner-fallback-emblem">${renderAssetLogo(store)}</div>
      ${
        showMeta
          ? `<div class="banner-fallback-meta">
               <span class="badge badge-muted" style="align-self:flex-start;">${escapeHtml(catLabel)}</span>
               <strong class="font-display" style="font-size:1rem;color:var(--ink);">${escapeHtml(store?.nama || 'Kedai FINDINEER')}</strong>
               <span class="text-muted" style="font-size:0.78rem;">${escapeHtml(store?.area || 'Kuliner Lokal')}</span>
             </div>`
          : ''
      }
    </div>
  `;

  if (bannerUrl) {
    return `
      <img src="${escapeHtml(bannerUrl)}" alt="Banner ${escapeHtml(store?.nama || '')}" class="cc-banner-img" loading="lazy" onerror="this.style.display='none';if(this.nextElementSibling)this.nextElementSibling.style.display='flex';" />
      <div style="display:none;width:100%;height:100%;">${fallbackHtml}</div>
    `;
  }
  return fallbackHtml;
}

function getStoreDexCode(store) {
  const { db } = getState();
  const idx = db.stores.findIndex((s) => s.id === store.id || s.slug === store.slug);
  const num = idx >= 0 ? idx + 1 : 1;
  return `#${String(num).padStart(3, '0')}`;
}

export function renderCollectibleStoreCard(store, { compact = false } = {}) {
  const openNow = typeof store.isOpenNow === 'boolean' ? store.isOpenNow : isStoreOpenNow(store.jam_buka);
  const typeCode = CATEGORY_CARD_CODES[store.kategori] || 'KULINER';
  const catLabel = CATEGORY_LABELS[store.kategori] || 'Kuliner';
  const dexCode = getStoreDexCode(store);
  const ratingCount = Number(store.rating_count || 0);
  const numericRating = Number(store.rating_avg || 0);
  const hasRating = ratingCount > 0;
  const ratingText = hasRating ? numericRating.toFixed(1).replace('.', ',') : 'Belum ada ulasan';
  const hoursLabel = getTodayHoursLabel(store.jam_buka);
  const activeModes = ['pre_order', 'dine_in', 'take_away'].filter((m) => store.metode_aktif?.[m]);
  const hasBanner = Boolean(resolveMediaUrl(store.foto_url));
  const liked = isStoreFavorited(store.id);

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

      <div class="cc-art-frame">
        ${renderStoreBannerVisual(store, { showMeta: false })}
        ${hasBanner ? `<div class="cc-logo-monogram">${renderAssetLogo(store)}</div>` : ''}
        <div class="cc-mobile-status">
          <span class="badge ${openNow ? 'badge-ok' : 'badge-err'}">${openNow ? 'Buka' : 'Tutup'}</span>
        </div>
        <div class="cc-like-corner" onclick="event.stopPropagation()">
          <button
            type="button"
            class="like-pill-btn ${liked ? 'is-liked' : ''}"
            data-action="toggle-like"
            data-store-id="${escapeHtml(store.id)}"
            aria-pressed="${liked ? 'true' : 'false'}"
            aria-label="${liked ? 'Hapus suka' : 'Sukai'} ${escapeHtml(store.nama)}"
          >
            ${liked ? ICONS.heartFilled : ICONS.heart}
          </button>
        </div>
      </div>

      <div class="cc-body">
        <div class="cc-title-row">
          <h3 class="cc-store-name">${escapeHtml(store.nama)}</h3>
          <div class="cc-title-meta">
            ${
              hasRating
                ? `<span class="cc-rating" aria-label="Rating ${escapeHtml(ratingText)} dari ${ratingCount} ulasan">★ ${escapeHtml(ratingText)}</span>`
                : `<span class="cc-rating is-unrated" aria-label="Belum ada ulasan">Belum diulas</span>`
            }
            <button
              type="button"
              class="cc-mobile-like ${liked ? 'is-liked' : ''}"
              data-action="toggle-like"
              data-store-id="${escapeHtml(store.id)}"
              aria-pressed="${liked ? 'true' : 'false'}"
              aria-label="${liked ? 'Hapus suka' : 'Sukai'} ${escapeHtml(store.nama)}"
              onclick="event.stopPropagation()"
            >
              ${liked ? ICONS.heartFilled : ICONS.heart}
            </button>
          </div>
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
  const logoUrl = resolveMediaUrl(venue?.logo_url);
  return `
    <article class="venue-card reveal-card" data-nav="#/venue/${escapeHtml(venue.slug)}" tabindex="0" role="link">
      <div class="venue-badge-logo">${logoUrl ? `<img src="${escapeHtml(logoUrl)}" alt="${escapeHtml(venue.nama)}" loading="lazy" />` : 'FC'}</div>
      <div class="stack-sm" style="gap:4px;min-width:0;flex:1;">
        <div class="row-between" style="gap:8px;">
          <h3 style="font-size:1.02rem;color:var(--ink);">${escapeHtml(venue.nama)}</h3>
          <span class="badge badge-muted">Foodcourt</span>
        </div>
        <div class="text-muted" style="font-size:0.86rem;">
          ${escapeHtml(venue.area)} &bull; ${venue.storeCount ?? 0} kedai
        </div>
      </div>
    </article>
  `;
}

export function renderFeaturedDishCard({ product, store }, index = 0) {
  const photoUrl = resolveMediaUrl(product.foto_url);
  const hue = Math.abs(index) % 4;
  return `
    <article class="menu-card reveal-card" data-hue="${hue}">
      <div class="menu-photo-zone" style="height:132px;" data-action="open-product-detail" data-product-id="${escapeHtml(product.id)}" data-store-slug="${escapeHtml(store.slug)}">
        <div class="menu-corner-badge">
          <span class="badge" style="background:var(--surface-white);color:var(--ink);">${escapeHtml(product.kategori)}</span>
        </div>
        ${
          photoUrl
            ? `<img src="${escapeHtml(photoUrl)}" alt="${escapeHtml(product.nama)}" loading="lazy" />`
            : `<div class="stage-food-float">${getFoodArtForCategory(store.kategori, product.nama)}</div>`
        }
      </div>
      <div class="menu-info-zone" style="padding:14px;">
        <div>
          <h3 class="menu-name" data-action="open-product-detail" data-product-id="${escapeHtml(product.id)}" data-store-slug="${escapeHtml(store.slug)}">${escapeHtml(product.nama)}</h3>
          <a href="#/store/${escapeHtml(store.slug)}" class="text-soft" style="font-size:0.78rem;display:block;margin-top:2px;">${escapeHtml(store.nama)}</a>
        </div>
        <div class="menu-price-row">
          <span class="menu-price-text">${formatRupiah(product.harga)}</span>
          <a href="#/store/${escapeHtml(store.slug)}" class="btn btn-sm btn-outline" style="min-height:30px;padding:4px 10px;">Pesan</a>
        </div>
      </div>
    </article>
  `;
}

export function renderProductMenuCard(product, { cartQty = 0, storeOpen = true, index = 0, storeSlug = '' } = {}) {
  const soldOut = product.stok <= 0;
  const lowStock = !soldOut && product.stok <= (product.ambang_stok ?? 5);
  const hue = Math.abs(index) % 4;
  const photoUrl = resolveMediaUrl(product.foto_url);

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
      <div class="menu-photo-zone" data-action="open-product-detail" data-product-id="${escapeHtml(product.id)}" data-store-slug="${escapeHtml(storeSlug)}">
        <div class="menu-corner-action" onclick="event.stopPropagation()">${renderDesktopAction()}</div>
        <div class="menu-corner-badge">
          <span class="badge" style="background:var(--surface-white);color:var(--ink);">${escapeHtml(product.kategori)}</span>
        </div>
        ${
          photoUrl
            ? `<img src="${escapeHtml(photoUrl)}" alt="${escapeHtml(product.nama)}" loading="lazy" />`
            : `<div class="stage-food-float">${getFoodArtForCategory('', product.nama)}</div>`
        }
      </div>

      <div class="menu-info-zone">
        <h3 class="menu-name" data-action="open-product-detail" data-product-id="${escapeHtml(product.id)}" data-store-slug="${escapeHtml(storeSlug)}">${escapeHtml(product.nama)}</h3>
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
