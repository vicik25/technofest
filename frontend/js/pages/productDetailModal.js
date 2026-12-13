/**
 * pages/productDetailModal.js — Product Detail view modal with safe media, stock, and cart actions.
 */

import { getFoodArtForCategory } from '../foodArt.js';
import { ICONS } from '../icons.js';
import { getState } from '../state.js';
import { fetchStoreDetail } from '../services/apiAdapter.js';
import { escapeHtml, formatRupiah, resolveMediaUrl } from '../utils.js';

export function buildProductDetailModalHtml(storeSlug, productId) {
  const { db } = getState();
  const detail = storeSlug ? fetchStoreDetail(storeSlug) : null;
  const product = detail?.products?.find((p) => p.id === productId) || db.products.find((p) => p.id === productId);
  if (!product) return null;

  const store = detail?.store || db.stores.find((s) => s.id === product.store_id);
  if (!store) return null;

  const state = getState();
  const inCart = state.cart.storeId === store.id ? state.cart.items.find((i) => i.productId === product.id)?.qty || 0 : 0;
  const soldOut = product.stok <= 0;
  const lowStock = !soldOut && product.stok <= (product.ambang_stok ?? 5);
  const storeOpen = typeof store.isOpenNow === 'boolean' ? store.isOpenNow : true;
  const photoUrl = resolveMediaUrl(product.foto_url);

  return `
    <div class="row-between">
      <span class="badge badge-warn">${escapeHtml(product.kategori)}</span>
      <button type="button" class="btn btn-sm btn-outline" data-action="close-modal">Tutup</button>
    </div>

    <div class="product-detail-grid">
      <div class="product-detail-media">
        ${
          photoUrl
            ? `<img src="${escapeHtml(photoUrl)}" alt="${escapeHtml(product.nama)}" />`
            : `<div class="stage-food-float">${getFoodArtForCategory(store.kategori, product.nama)}</div>`
        }
      </div>

      <div class="stack-sm">
        <h2 class="font-display" style="font-size:1.35rem;color:var(--ink);">${escapeHtml(product.nama)}</h2>
        <a href="#/store/${escapeHtml(store.slug)}" class="text-cobalt" style="font-size:0.86rem;font-weight:700;" data-action="close-modal">
          ${ICONS.store} ${escapeHtml(store.nama)} &bull; ${escapeHtml(store.area)}
        </a>
        <div class="font-display" style="font-size:1.45rem;color:var(--tomato-deep);">${formatRupiah(product.harga)}</div>
        <div class="row-wrap">
          ${
            soldOut
              ? `<span class="badge badge-err">Stok Habis</span>`
              : lowStock
              ? `<span class="badge badge-warn">Stok menipis (sisa ${product.stok})</span>`
              : `<span class="badge badge-ok">Tersedia (${product.stok} porsi)</span>`
          }
          ${!storeOpen ? `<span class="badge badge-err">Kedai Tutup</span>` : ''}
        </div>
      </div>
    </div>

    <div class="row-between" style="border-top:1px solid var(--sand-line);padding-top:14px;">
      ${
        inCart > 0
          ? `
            <div class="qty-control">
              <button type="button" class="qty-btn" data-action="menu-qty" data-product-id="${escapeHtml(product.id)}" data-delta="-1">-</button>
              <strong class="mono-code">${inCart} di keranjang</strong>
              <button type="button" class="qty-btn" data-action="menu-qty" data-product-id="${escapeHtml(product.id)}" data-delta="1">+</button>
            </div>
            <a href="#/checkout" class="btn btn-primary" data-action="close-modal">Lanjut Checkout</a>
          `
          : `
            <span class="text-muted" style="font-size:0.85rem;">Pesanan diproses langsung oleh ${escapeHtml(store.nama)}.</span>
            <button
              type="button"
              class="btn btn-primary"
              ${soldOut || !storeOpen ? 'disabled' : ''}
              data-action="add-to-cart"
              data-product-id="${escapeHtml(product.id)}"
            >
              ${soldOut ? 'Stok Habis' : !storeOpen ? 'Kedai Sedang Tutup' : '+ Tambah ke Keranjang'}
            </button>
          `
      }
    </div>
  `;
}
