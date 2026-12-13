/**
 * pages/merchantProductsPage.js — Merchant Menu, HPP & Stock (/owner/products)
 */

import { ICONS } from '../icons.js';
import { MERCHANT_MINI_ART } from '../foodArt.js';
import { getState } from '../state.js';
import { fetchOwnerProducts } from '../services/apiAdapter.js';
import { renderEmptyState, renderMediaUploadField } from '../components/feedback.js';
import { renderMerchantShell } from '../components/shell.js';
import { escapeHtml, formatRupiah, resolveMediaUrl } from '../utils.js';
import { requireOwnerStore } from './merchantGuard.js';
import { renderOwnerSetupPage } from './merchantSetupPage.js';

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

  const isSubmitting = Boolean(state.submittingKeys['owner-product-form']);
  const isUploadingPhoto = Boolean(state.submittingKeys['upload-prod-photo']);

  const hargaNum = Number(productFormDraft.harga) || 0;
  const hppNum = Number(productFormDraft.hpp) || 0;
  const estMargin = hargaNum - hppNum;
  const estMarginPct = hargaNum > 0 ? Math.round((estMargin / hargaNum) * 100) : 0;

  const body = `
    <div class="merchant-page-opener reveal-card">
      <div class="row-wrap" style="gap:14px;">
        <div class="cartoon-mini-svg">${MERCHANT_MINI_ART.products}</div>
        <div>
          <strong style="font-size:1.04rem;color:var(--ink);">Etalase Menu, HPP &amp; Stok</strong>
          <div class="text-muted" style="font-size:0.82rem;">Atur hidangan, modal HPP per porsi, &amp; stok harian.</div>
        </div>
      </div>
      <span class="mono-code text-soft" style="font-size:0.78rem;">${allProducts.length} total menu</span>
    </div>

    <div class="products-split">
      <div class="stack-md">
        <div class="paper-panel row-wrap">
          <div class="search-bar-wrap">
            ${ICONS.search}
            <input id="owner-prod-search-input" type="search" class="input search-bar-input" placeholder="Cari menu..." value="${escapeHtml(f.productSearch)}" data-action="owner-prod-search" />
          </div>
          <button type="button" class="chip ${f.productFilter === 'all' ? 'is-active' : ''}" data-action="owner-prod-filter" data-val="all">Semua (${allProducts.length})</button>
          <button type="button" class="chip ${f.productFilter === 'low' ? 'is-active' : ''}" data-action="owner-prod-filter" data-val="low">Stok tipis</button>
          <button type="button" class="btn btn-sm btn-primary" data-action="owner-prod-new">+ Tambah</button>
        </div>

        ${
          filtered.length > 0
            ? `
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
                        const thumbUrl = resolveMediaUrl(p.foto_url);
                        return `
                          <tr class="${isLow ? 'is-low-stock' : ''} ${isSel ? 'is-selected-row' : ''}" style="cursor:pointer;" data-action="owner-prod-select" data-product-id="${escapeHtml(p.id)}">
                            <td>
                              <div class="row-wrap" style="gap:10px;">
                                <div style="width:40px;height:40px;border-radius:8px;background:var(--sand);border:1px solid var(--sand-line);overflow:hidden;display:grid;place-items:center;flex-shrink:0;">
                                  ${thumbUrl ? `<img src="${escapeHtml(thumbUrl)}" alt="${escapeHtml(p.nama)}" style="width:100%;height:100%;object-fit:cover;"/>` : ICONS.imageSlot}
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
            `
            : renderEmptyState({
                title: 'Belum ada produk yang sesuai',
                description: 'Tambahkan menu baru di panel sebelah kanan atau reset pencarian.',
                artHtml: MERCHANT_MINI_ART.products,
              })
        }
      </div>

      <form id="owner-product-form" class="paper-panel paper-panel-accent-yellow sticky-aside stack-md">
        <div class="row-between">
          <h2 class="font-display" style="font-size:1.15rem;color:var(--ink);">${productFormDraft.id ? 'Ubah produk' : 'Tambah produk baru'}</h2>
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
            <input id="pf-harga" name="harga" type="number" min="500" class="input" value="${escapeHtml(productFormDraft.harga)}" data-action="owner-prod-price-input" required />
          </div>
          <div class="field" style="flex:1;">
            <label class="field-label" for="pf-hpp">HPP / modal (Rp)</label>
            <input id="pf-hpp" name="hpp" type="number" min="0" class="input" value="${escapeHtml(productFormDraft.hpp)}" data-action="owner-prod-hpp-input" required />
          </div>
        </div>

        ${
          hargaNum > 0
            ? `<div class="paper-well row-between" style="padding:10px 12px;font-size:0.84rem;">
                <span>Estimasi Margin / Porsi</span>
                <strong class="${estMargin >= 0 ? 'text-ok' : 'text-err'}">${formatRupiah(estMargin)} (${estMarginPct}%)</strong>
              </div>`
            : ''
        }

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

        ${renderMediaUploadField({
          label: 'Foto produk',
          required: false,
          currentUrl: productFormDraft.foto_url,
          uploadAction: 'owner-prod-upload',
          removeAction: 'owner-prod-remove-photo',
          isLogo: false,
          isUploading: isUploadingPhoto,
          hint: 'JPG, PNG, atau WebP (maks. 2 MB)',
        })}

        <label class="checkbox-row">
          <input type="checkbox" name="aktif" ${productFormDraft.aktif ? 'checked' : ''} />
          <span>Tampilkan di halaman toko dan POS</span>
        </label>

        <button type="submit" class="btn btn-primary btn-block ${isSubmitting ? 'is-loading' : ''}" ${isSubmitting ? 'disabled' : ''}>
          ${isSubmitting ? '<span class="spinner-dot"></span> Menyimpan produk…' : 'Simpan produk'}
        </button>
        <p class="text-soft" style="font-size:0.76rem;text-align:center;">
          Menu yang pernah dipesan hanya dapat dinonaktifkan (saklar Tampil) agar riwayat dan laporan laba tetap utuh.
        </p>
      </form>
    </div>
  `;

  return renderMerchantShell('/owner/products', 'Produk & Stok', body);
}
