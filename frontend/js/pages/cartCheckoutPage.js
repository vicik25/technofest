/**
 * pages/cartCheckoutPage.js — Cart & Checkout (/checkout)
 */

import { ICONS } from '../icons.js';
import { CARTOON_SCENES, getFoodArtForCategory } from '../foodArt.js';
import { getState } from '../state.js';
import {
  fetchStoreDetail,
  getAvailableTables,
  getCurrentProfile,
  storeUsesTables,
} from '../services/apiAdapter.js';
import {
  PAYMENT_METHOD_LABELS,
  SERVICE_MODE_LABELS,
  escapeHtml,
  formatRupiah,
  resolveMediaUrl,
} from '../utils.js';
import { renderEmptyState } from '../components/feedback.js';
import { renderPublicShell } from '../components/shell.js';

export const checkoutDraft = {
  storeId: null,
  modeLayanan: null,
  posisi: 'here',
  arrivalTime: '',
  pickupDateTime: '',
  selectedTableId: null,
  reuseBookingId: null,
  paymentChannel: null,
  catatan: '',
};

function defaultTimeValue(offsetMinutes = 30) {
  const d = new Date(Date.now() + offsetMinutes * 60000);
  const hh = String(d.getHours()).padStart(2, '0');
  const mm = String(d.getMinutes()).padStart(2, '0');
  return `${hh}:${mm}`;
}

function defaultDateTimeLocal(offsetHours = 2) {
  const d = new Date(Date.now() + offsetHours * 3600 * 1000);
  const pad = (n) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

export function buildTimeIsoFromToday(hhmm) {
  if (!hhmm) return new Date().toISOString();
  const [hh, mm] = hhmm.split(':').map(Number);
  const d = new Date();
  d.setHours(hh || 12, mm || 0, 0, 0);
  return d.toISOString();
}

export function renderCartCheckoutPage() {
  const state = getState();
  const profile = getCurrentProfile();

  if (!state.cart.storeId || state.cart.items.length === 0) {
    return renderPublicShell(
      '/checkout',
      `<div class="container page-section">${renderEmptyState({
        title: 'Keranjang masih kosong',
        description: 'Pilih kedai dan tambahkan menu favoritmu terlebih dahulu sebelum melanjutkan checkout.',
        ctaLabel: 'Jelajahi Kedai',
        ctaHref: '#/kedai',
        artHtml: CARTOON_SCENES.cartBag,
      })}</div>`
    );
  }

  if (!profile) {
    return renderPublicShell(
      '/checkout',
      `<div class="container page-section">
        <div class="paper-panel paper-panel-accent-red stack-md" style="max-width:580px;margin:auto;padding:28px;text-align:center;">
          <div style="margin:auto;max-width:170px;">${CARTOON_SCENES.cartBag}</div>
          <span class="badge badge-cobalt" style="align-self:center;">Langkah terakhir sebelum memesan</span>
          <h1 class="font-display" style="font-size:1.5rem;color:var(--ink);">Masuk atau daftar untuk Checkout</h1>
          <p class="text-muted">
            Tas dari <strong>${escapeHtml(state.cart.storeName)}</strong> (${state.cart.items.reduce((s, i) => s + i.qty, 0)} item) tetap aman tersimpan.
          </p>
          <div class="row-wrap" style="justify-content:center;">
            <a href="#/register?redirect=/checkout" class="btn btn-lg btn-primary">Daftar dengan Nama &amp; WhatsApp</a>
            <a href="#/login?redirect=/checkout" class="btn btn-lg btn-outline">Sudah Punya Akun? Masuk</a>
          </div>
          <div data-demo-only style="border-top:1px solid var(--sand-line);padding-top:12px;">
            <span class="text-soft" style="font-size:0.8rem;">Atau uji instan dengan akun demo:</span>
            <button type="button" class="btn btn-sm btn-yellow" style="margin-left:8px;" data-action="demo-login" data-role="customer" data-redirect="/checkout">Masuk sebagai Rina (Pelanggan)</button>
          </div>
        </div>
      </div>`
    );
  }

  const storeDetail = fetchStoreDetail(state.cart.storeSlug);
  if (!storeDetail) {
    return renderPublicShell('/checkout', `<div class="container page-section"><div class="paper-panel">Toko tidak ditemukan.</div></div>`);
  }

  const { store } = storeDetail;
  const enabledModes = ['dine_in', 'take_away', 'pre_order'].filter((m) => store.metode_aktif?.[m]);
  const enabledPayments = ['tunai', 'qris', 'transfer'].filter((p) => store.metode_bayar_aktif?.[p]);

  if (checkoutDraft.storeId !== store.id) {
    checkoutDraft.storeId = store.id;
    checkoutDraft.modeLayanan = enabledModes[0] || 'take_away';
    checkoutDraft.posisi = 'here';
    checkoutDraft.arrivalTime = defaultTimeValue(30);
    checkoutDraft.pickupDateTime = defaultDateTimeLocal(Math.max(2, store.preorder_min_jam || 2));
    checkoutDraft.selectedTableId = null;
    checkoutDraft.reuseBookingId = null;
    checkoutDraft.paymentChannel = enabledPayments[0] || 'tunai';
    checkoutDraft.catatan = '';
  }

  if (!enabledModes.includes(checkoutDraft.modeLayanan)) {
    checkoutDraft.modeLayanan = enabledModes[0] || 'take_away';
  }
  if (!enabledPayments.includes(checkoutDraft.paymentChannel)) {
    checkoutDraft.paymentChannel = enabledPayments[0] || 'tunai';
  }

  const usesTables = storeUsesTables(store);
  const checkTimeIso =
    checkoutDraft.modeLayanan === 'dine_in' && checkoutDraft.posisi === 'coming'
      ? buildTimeIsoFromToday(checkoutDraft.arrivalTime)
      : new Date().toISOString();

  const tables = usesTables ? getAvailableTables(store.id, checkTimeIso) : [];
  checkoutDraft.reuseBookingId = null;

  const selectedTableObj = tables.find((t) => t.table_id === checkoutDraft.selectedTableId);
  const total = state.cart.items.reduce((sum, i) => sum + i.harga * i.qty, 0);
  const totalQty = state.cart.items.reduce((sum, i) => sum + i.qty, 0);
  const isSubmitting = Boolean(state.submittingKeys['place-order']);
  const needsTableChoice = checkoutDraft.modeLayanan === 'dine_in' && usesTables && tables.length > 0;
  const missingRequiredTable = needsTableChoice && !checkoutDraft.selectedTableId;

  let serviceDetailsHtml = '';
  if (checkoutDraft.modeLayanan === 'dine_in') {
    if (!usesTables || tables.length === 0) {
      serviceDetailsHtml = `
        <div class="paper-well stack-sm" style="gap:4px;">
          <strong>${store.venue_id ? 'Dine-in di Foodcourt (Tanpa Nomor Meja)' : 'Dine-in Tanpa Nomor Meja'}</strong>
          <p class="text-muted" style="font-size:0.86rem;">
            Pesanan dipanggil atas nama <strong>${escapeHtml(profile.nama)}</strong> saat siap disajikan. Tidak perlu memilih meja.
          </p>
        </div>
      `;
    } else {
      serviceDetailsHtml = `
        <div class="stack-md">
          <div class="stack-sm">
            <span class="field-label">Posisi kamu saat ini</span>
            <div class="row-wrap">
              <button type="button" class="chip ${checkoutDraft.posisi === 'here' ? 'is-active' : ''}" data-action="co-posisi" data-pos="here">Sudah di tempat</button>
              <button type="button" class="chip ${checkoutDraft.posisi === 'coming' ? 'is-active' : ''}" data-action="co-posisi" data-pos="coming">Akan datang</button>
              ${
                checkoutDraft.posisi === 'coming'
                  ? `<label class="row-wrap" style="font-size:0.84rem;font-weight:700;">
                      <span>Jam datang:</span>
                      <input type="time" class="input" style="width:auto;" value="${escapeHtml(checkoutDraft.arrivalTime)}" data-action="co-arrival-time" />
                    </label>`
                  : ''
              }
            </div>
          </div>

          <div class="stack-sm">
            <div class="row-between">
              <span class="field-label">Pilih Nomor Meja (durasi ${store.durasi_meja_menit} menit)</span>
              <div class="row-wrap" style="font-size:0.75rem;gap:10px;">
                <span><span class="badge badge-ok">Kosong</span></span>
                <span><span class="badge badge-muted">Terisi</span></span>
                <span><span class="badge badge-cobalt-solid">Pilihanmu</span></span>
              </div>
            </div>
            <div class="table-grid">
              ${tables
                .map((t) => {
                  const isSel = checkoutDraft.selectedTableId === t.table_id;
                  return `
                    <button
                      type="button"
                      class="table-tile ${!t.tersedia ? 'is-occupied' : isSel ? 'is-selected' : ''}"
                      ${!t.tersedia ? 'disabled' : ''}
                      data-action="co-select-table"
                      data-table-id="${escapeHtml(t.table_id)}"
                    >
                      <span>Meja ${t.nomor}</span>
                      <small>${t.tersedia ? `${t.kapasitas} org` : 'Terisi'}</small>
                    </button>
                  `;
                })
                .join('')}
            </div>
          </div>
        </div>
      `;
    }
  } else if (checkoutDraft.modeLayanan === 'take_away') {
    serviceDetailsHtml = `
      <div class="field" style="max-width:260px;">
        <label class="field-label" for="co-takeaway-time">Jam ambil pesanan (hari ini)</label>
        <input id="co-takeaway-time" type="time" class="input" value="${escapeHtml(checkoutDraft.arrivalTime || defaultTimeValue(25))}" data-action="co-arrival-time" required />
        <span class="field-hint">Pesanan langsung masuk antrean dapur.</span>
      </div>
    `;
  } else if (checkoutDraft.modeLayanan === 'pre_order') {
    serviceDetailsHtml = `
      <div class="field" style="max-width:300px;">
        <label class="field-label" for="co-preorder-dt">Tanggal &amp; jam ambil Pre-order</label>
        <input id="co-preorder-dt" type="datetime-local" class="input" value="${escapeHtml(checkoutDraft.pickupDateTime)}" data-action="co-preorder-dt" required />
        <span class="field-hint">Minimal pemesanan ${store.preorder_min_jam || 2} jam sebelum waktu ambil.</span>
      </div>
    `;
  }

  const selectedTableLabel =
    checkoutDraft.modeLayanan !== 'dine_in'
      ? `${SERVICE_MODE_LABELS[checkoutDraft.modeLayanan]} · ${
          checkoutDraft.modeLayanan === 'take_away'
            ? checkoutDraft.arrivalTime || defaultTimeValue(25)
            : checkoutDraft.pickupDateTime.replace('T', ' ')
        }`
      : !usesTables || tables.length === 0
      ? `Dine-in · a.n. ${profile.nama}`
      : selectedTableObj
      ? `Dine-in · Meja ${selectedTableObj.nomor}`
      : 'Belum pilih meja';

  const html = `
    <section class="page-hero-red">
      <div class="container">
        <div class="page-hero-grid">
          <div class="stack-sm">
            <a href="#/store/${escapeHtml(store.slug)}" style="font-size:0.84rem;font-weight:700;color:var(--butter);text-decoration:underline;align-self:flex-start;">&larr; Kembali ke ${escapeHtml(store.nama)}</a>
            <h1 class="font-display" style="font-size:clamp(1.55rem,3.2vw,2.2rem);color:var(--on-hero-text);line-height:1.12;">
              Tas &amp; Checkout (${totalQty} item)
            </h1>
            <p style="font-size:0.9rem;color:var(--on-hero-sub);max-width:46ch;">
              Periksa pesanan dari <strong>${escapeHtml(store.nama)}</strong>, lalu pilih layanan.
            </p>
            <div class="row-wrap" style="padding-top:4px;">
              <span class="badge badge-warn">${ICONS.cart} &nbsp;${totalQty} Menu Siap Pesan</span>
            </div>
          </div>

          <div class="page-hero-art-box">
            ${CARTOON_SCENES.cartBag}
          </div>
        </div>
      </div>
    </section>

    <div class="container page-section">
      <div class="checkout-split">
        <div class="stack-lg">
          <section class="paper-panel stack-md">
            <div class="row-between">
              <h2 style="font-size:1.1rem;">1. Menu dalam tas</h2>
              <span class="mono-code text-soft" style="font-size:0.8rem;">${state.cart.items.length} jenis &bull; ${totalQty} porsi</span>
            </div>

            <div class="stack-md" style="gap:14px;">
              ${state.cart.items
                .map((item) => {
                  const thumbUrl = resolveMediaUrl(item.foto_url);
                  const unitPrice = formatRupiah(item.harga);
                  const lineSubtotal = formatRupiah(item.harga * item.qty);
                  return `
                    <div class="cart-item-card">
                      <div class="cart-item-thumb">
                        ${
                          thumbUrl
                            ? `<img src="${escapeHtml(thumbUrl)}" alt="${escapeHtml(item.nama)}" loading="lazy" />`
                            : getFoodArtForCategory(store.kategori, item.nama)
                        }
                      </div>

                      <div class="cart-item-info">
                        <strong style="font-size:0.98rem;color:var(--ink);line-height:1.28;">${escapeHtml(item.nama)}</strong>
                        ${item.variasi ? `<span class="text-soft" style="font-size:0.78rem;">Pilihan: ${escapeHtml(item.variasi)}</span>` : ''}
                        <span class="mono-code text-muted" style="font-size:0.8rem;">${unitPrice} &times; ${item.qty}</span>
                      </div>

                      <div class="cart-item-right">
                        <strong style="font-size:1rem;color:var(--tomato-deep);font-family:var(--font-heading);">${lineSubtotal}</strong>
                        <div class="row-wrap" style="gap:6px;">
                          <div class="qty-control">
                            <button type="button" class="qty-btn" data-action="menu-qty" data-product-id="${escapeHtml(item.productId)}" data-delta="-1" aria-label="Kurangi jumlah ${escapeHtml(item.nama)}">-</button>
                            <strong class="mono-code" style="font-size:0.84rem;min-width:18px;text-align:center;">${item.qty}</strong>
                            <button type="button" class="qty-btn" data-action="menu-qty" data-product-id="${escapeHtml(item.productId)}" data-delta="1" aria-label="Tambah jumlah ${escapeHtml(item.nama)}">+</button>
                          </div>
                          <button type="button" class="cart-del-btn" data-action="menu-qty" data-product-id="${escapeHtml(item.productId)}" data-delta="-${item.qty}" title="Hapus ${escapeHtml(item.nama)}" aria-label="Hapus ${escapeHtml(item.nama)}">
                            ${ICONS.trash}
                          </button>
                        </div>
                      </div>
                    </div>
                  `;
                })
                .join('')}
            </div>
          </section>

          <section class="paper-panel stack-md">
            <h2 style="font-size:1.1rem;">2. Layanan &amp; catatan</h2>
            <div class="chip-row">
              ${enabledModes
                .map(
                  (m) => `
                <button type="button" class="chip ${checkoutDraft.modeLayanan === m ? 'is-active' : ''}" data-action="co-mode" data-mode="${m}">
                  ${SERVICE_MODE_LABELS[m]}
                </button>
              `
                )
                .join('')}
            </div>

            ${serviceDetailsHtml}

            <div class="field">
              <label class="field-label" for="co-notes">
                <span>Catatan dapur (opsional)</span>
                <span class="field-hint">${checkoutDraft.catatan.length}/200</span>
              </label>
              <input id="co-notes" type="text" maxlength="200" class="input" placeholder="Mis. Sambal dipisah, kurangi es..." value="${escapeHtml(checkoutDraft.catatan)}" data-action="co-notes" />
            </div>
          </section>

          <section class="paper-panel stack-md">
            <h2 style="font-size:1.1rem;">3. Metode pembayaran</h2>
            <div class="steps-3" style="grid-template-columns:repeat(auto-fit,minmax(175px,1fr));">
              ${enabledPayments
                .map((pm) => {
                  const sel = checkoutDraft.paymentChannel === pm;
                  const pmIcon = pm === 'tunai' ? ICONS.cashier : pm === 'qris' ? ICONS.qr : ICONS.receipt;
                  const sub =
                    pm === 'tunai'
                      ? 'Bayar tunai di kasir'
                      : pm === 'qris'
                      ? 'Scan QRIS toko & unggah bukti'
                      : 'Transfer rekening & unggah bukti';
                  return `
                    <button
                      type="button"
                      class="paper-well stack-sm"
                      style="text-align:left;cursor:pointer;border:var(--border-subtle);border-color:${sel ? 'var(--tomato)' : 'var(--ink)'};background:${sel ? 'var(--butter-soft)' : 'var(--cream-card)'};box-shadow:${sel ? 'var(--shadow-brutal-sm)' : 'none'};"
                      data-action="co-payment"
                      data-pm="${pm}"
                    >
                      <div class="row-between">
                        <span class="row-wrap" style="gap:6px;">${pmIcon} <strong>${PAYMENT_METHOD_LABELS[pm]}</strong></span>
                        ${sel ? `<span class="badge badge-cobalt-solid">Dipilih</span>` : ''}
                      </div>
                      <span class="text-muted" style="font-size:0.8rem;">${sub}</span>
                    </button>
                  `;
                })
                .join('')}
            </div>
          </section>
        </div>

        <aside class="paper-panel paper-panel-accent-yellow sticky-aside stack-md">
          <h2 class="font-display" style="font-size:1.22rem;color:var(--ink);">Ringkasan checkout</h2>

          <div class="paper-well stack-sm" style="gap:6px;font-size:0.86rem;">
            <div class="row-between"><span class="text-muted">Pemesan</span><strong>${escapeHtml(profile.nama)}</strong></div>
            <div class="row-between"><span class="text-muted">WhatsApp</span><strong class="mono-code">${escapeHtml(profile.no_wa)}</strong></div>
            <div class="row-between"><span class="text-muted">Layanan</span><strong>${escapeHtml(selectedTableLabel)}</strong></div>
            <div class="row-between"><span class="text-muted">Metode</span><strong>${escapeHtml(PAYMENT_METHOD_LABELS[checkoutDraft.paymentChannel] || '')}</strong></div>
            <div class="row-between"><span class="text-muted">Jumlah item</span><strong>${totalQty} menu</strong></div>
          </div>

          <div class="row-between" style="padding-top:4px;border-top:2px dashed var(--ink);">
            <strong>Total Bayar</strong>
            <strong class="font-display" style="font-size:1.5rem;color:var(--tomato-deep);">${formatRupiah(total)}</strong>
          </div>

          <button
            type="button"
            class="btn btn-lg btn-primary btn-block ${isSubmitting ? 'is-loading' : ''}"
            ${isSubmitting || missingRequiredTable ? 'disabled' : ''}
            data-action="place-order"
          >
            ${
              isSubmitting
                ? '<span class="spinner-dot"></span> Membuat pesanan…'
                : missingRequiredTable
                ? 'Pilih meja dulu'
                : 'Buat pesanan'
            }
          </button>

          <p class="text-soft" style="font-size:0.78rem;text-align:center;">
            ${
              checkoutDraft.paymentChannel === 'tunai'
                ? 'Pesanan langsung masuk antrean toko. Bayar tunai di kasir.'
                : 'Instruksi QRIS / rekening dan unggah bukti tampil setelah pesanan dibuat.'
            }
          </p>

          <button type="button" class="btn btn-sm btn-danger-outline btn-block" data-action="clear-cart">
            ${ICONS.trash} Kosongkan Tas
          </button>
        </aside>
      </div>
    </div>
  `;

  return renderPublicShell('/checkout', html);
}
