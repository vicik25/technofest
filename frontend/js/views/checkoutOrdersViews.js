/**
 * views/checkoutOrdersViews.js — Customer Checkout (4.7) & Order History / Reviews (4.8)
 */

import { ICONS, renderStars } from '../icons.js';
import { getState } from '../state.js';
import {
  fetchMyOrders,
  fetchStoreDetail,
  getAvailableTables,
  getCurrentProfile,
  getStorePaymentInfo,
} from '../apiAdapter.js';
import {
  ORDER_STATUS_LABELS,
  PAYMENT_METHOD_LABELS,
  PAYMENT_STATUS_LABELS,
  SERVICE_MODE_LABELS,
  escapeHtml,
  formatDateTimeId,
  formatRupiah,
  formatTimeOnly,
} from '../utils.js';
import { renderPublicShell } from './components.js';

// Transient checkout UI draft stored on module scope so state changes don't lose selections
export const checkoutDraft = {
  storeId: null,
  modeLayanan: null,
  posisi: 'here', // 'here' | 'coming'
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

// ==========================================================================
// 4.7 KERANJANG & CHECKOUT (/checkout)
// ==========================================================================
export function renderCheckoutPage() {
  const state = getState();
  const profile = getCurrentProfile();

  if (!state.cart.storeId || state.cart.items.length === 0) {
    return renderPublicShell(
      '/checkout',
      `<div class="container page-section">
        <div class="paper-panel stack-md" style="max-width:560px;margin:auto;text-align:center;padding:34px;">
          <h1 class="font-display" style="font-size:1.45rem;color:var(--cobalt-deep);">Keranjang masih kosong</h1>
          <p class="text-muted">Pilih kedai dan tambahkan menu favoritmu terlebih dahulu.</p>
          <div><a href="#/kedai" class="btn btn-primary">Jelajahi Kedai</a></div>
        </div>
      </div>`
    );
  }

  if (!profile) {
    return renderPublicShell(
      '/checkout',
      `<div class="container page-section">
        <div class="paper-panel stack-md" style="max-width:580px;margin:auto;padding:28px;">
          <span class="badge badge-cobalt" style="align-self:flex-start;">Langkah terakhir sebelum memesan</span>
          <h1 class="font-display" style="font-size:1.5rem;color:var(--cobalt-deep);">Masuk atau daftar untuk melanjutkan Checkout</h1>
          <p class="text-muted">
            Keranjangmu dari <strong>${escapeHtml(state.cart.storeName)}</strong> (${state.cart.items.reduce((s, i) => s + i.qty, 0)} item) aman tersimpan dan akan langsung dimuat kembali setelah masuk.
          </p>
          <div class="row-wrap">
            <a href="#/register?redirect=/checkout" class="btn btn-lg btn-primary">Daftar dengan Nama &amp; WhatsApp</a>
            <a href="#/login?redirect=/checkout" class="btn btn-lg btn-outline">Sudah Punya Akun? Masuk</a>
          </div>
          <div style="border-top:1px solid var(--border-line);padding-top:12px;">
            <span class="text-soft" style="font-size:0.8rem;">Atau uji instan dengan akun demo:</span>
            <button type="button" class="btn btn-sm btn-paper" style="margin-left:8px;" data-action="demo-login" data-role="customer" data-redirect="/checkout">Masuk sebagai Rina (Pelanggan)</button>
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

  const usesTables = Boolean(store.venue_id || store.pakai_nomor_meja);
  const checkTimeIso =
    checkoutDraft.modeLayanan === 'dine_in' && checkoutDraft.posisi === 'coming'
      ? buildTimeIsoFromToday(checkoutDraft.arrivalTime)
      : new Date().toISOString();

  const tables = usesTables ? getAvailableTables(store.id, checkTimeIso) : [];
  const activeVenueBooking =
    store.venue_id && state.activeVenueBooking && state.activeVenueBooking.venueId === store.venue_id
      ? state.activeVenueBooking
      : null;

  if (activeVenueBooking && !checkoutDraft.selectedTableId && !checkoutDraft.reuseBookingId) {
    checkoutDraft.reuseBookingId = activeVenueBooking.bookingId;
  }

  const selectedTableObj = tables.find((t) => t.table_id === checkoutDraft.selectedTableId);
  const total = state.cart.items.reduce((sum, i) => sum + i.harga * i.qty, 0);

  let serviceDetailsHtml = '';
  if (checkoutDraft.modeLayanan === 'dine_in') {
    if (!usesTables) {
      serviceDetailsHtml = `
        <div class="paper-well stack-sm" style="gap:4px;">
          <strong>Kedai tanpa nomor meja</strong>
          <p class="text-muted" style="font-size:0.86rem;">
            Pesanan dipanggil atas nama <strong>${escapeHtml(profile.nama)}</strong> saat siap disajikan.
          </p>
        </div>
      `;
    } else {
      serviceDetailsHtml = `
        <div class="stack-md">
          ${
            activeVenueBooking
              ? `
                <div class="notice-banner is-cobalt">
                  ${ICONS.dineIn}
                  <div style="flex:1;">
                    <strong>Kamu punya meja aktif di ${escapeHtml(store.venue?.nama || 'Foodcourt ini')}: Meja ${activeVenueBooking.tableNomor}</strong>
                    <div class="row-wrap" style="margin-top:8px;">
                      <button type="button" class="chip ${checkoutDraft.reuseBookingId ? 'is-active' : ''}" data-action="co-reuse-table" data-booking-id="${escapeHtml(activeVenueBooking.bookingId)}">
                        Pakai Meja ${activeVenueBooking.tableNomor} (Meja yang sama)
                      </button>
                      <button type="button" class="chip ${!checkoutDraft.reuseBookingId ? 'is-active' : ''}" data-action="co-pick-new-table">
                        Pilih Meja Lain
                      </button>
                    </div>
                  </div>
                </div>
              `
              : ''
          }

          ${
            !checkoutDraft.reuseBookingId
              ? `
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
                    <span class="field-label">${store.venue ? 'Pilih Meja Bersama Foodcourt' : 'Pilih Nomor Meja'} (durasi ${store.durasi_meja_menit} menit)</span>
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
              `
              : ''
          }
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
      : !usesTables
      ? `Dine-in · a.n. ${profile.nama}`
      : checkoutDraft.reuseBookingId && activeVenueBooking
      ? `Dine-in · Meja ${activeVenueBooking.tableNomor} (Gabung meja)`
      : selectedTableObj
      ? `Dine-in · Meja ${selectedTableObj.nomor}`
      : 'Belum pilih meja';

  const html = `
    <div class="container page-section stack-md">
      <div class="row-between">
        <div>
          <a href="#/store/${escapeHtml(store.slug)}" class="text-cobalt" style="font-size:0.85rem;font-weight:700;">&larr; Kembali ke ${escapeHtml(store.nama)}</a>
          <div style="margin-top:8px;">
            <span class="manga-chapter-kicker"><span class="manga-chapter-num">CHECKOUT</span> KONFIRMASI PESANAN</span>
            <h1 class="font-display" style="font-size:1.55rem;color:var(--ink);">${escapeHtml(store.nama)}</h1>
          </div>
        </div>
      </div>

      <div class="checkout-split">
        <!-- Left Config -->
        <div class="stack-md">
          <section class="paper-panel stack-md">
            <h2 style="font-size:1.08rem;">1. Mode pesanan</h2>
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
                <span>Catatan untuk toko (opsional)</span>
                <span class="field-hint">${checkoutDraft.catatan.length}/200</span>
              </label>
              <input id="co-notes" type="text" maxlength="200" class="input" placeholder="Mis. Sambal dipisah, jangan pakai daun bawang..." value="${escapeHtml(checkoutDraft.catatan)}" data-action="co-notes" />
            </div>
          </section>

          <section class="paper-panel stack-md">
            <div>
              <h2 style="font-size:1.08rem;">2. Pembayaran (metode yang diaktifkan toko)</h2>
              <p class="text-muted" style="font-size:0.84rem;">Uang masuk langsung ke toko, bukan lewat platform.</p>
            </div>

            <div class="steps-3" style="grid-template-columns:repeat(auto-fit,minmax(175px,1fr));">
              ${enabledPayments
                .map((pm) => {
                  const sel = checkoutDraft.paymentChannel === pm;
                  const sub =
                    pm === 'tunai'
                      ? 'Lunas saat membayar di kasir'
                      : pm === 'qris'
                      ? 'Scan QRIS toko & unggah bukti'
                      : 'Transfer ke rekening toko & unggah bukti';
                  return `
                    <button
                      type="button"
                      class="paper-well stack-sm"
                      style="text-align:left;cursor:pointer;border:var(--border-subtle);border-color:${sel ? 'var(--brand-red)' : 'var(--border-ink)'};background:${sel ? 'var(--warn-bg)' : 'var(--paper-card)'};box-shadow:${sel ? 'var(--shadow-brutal-sm)' : 'none'};"
                      data-action="co-payment"
                      data-pm="${pm}"
                    >
                      <div class="row-between">
                        <strong>${PAYMENT_METHOD_LABELS[pm]}</strong>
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

        <!-- Right Summary -->
        <aside class="paper-panel sticky-aside stack-md">
          <h2 class="font-display" style="font-size:1.2rem;color:var(--cobalt-deep);">Ringkasan pesanan</h2>
          <div class="stack-sm">
            ${state.cart.items
              .map(
                (item) => `
              <div class="row-between" style="padding-bottom:8px;border-bottom:1px solid var(--border-line);">
                <div style="min-width:0;flex:1;">
                  <div style="font-weight:700;font-size:0.9rem;">${escapeHtml(item.nama)}</div>
                  <div class="qty-control" style="margin-top:4px;">
                    <button type="button" class="qty-btn" data-action="menu-qty" data-product-id="${escapeHtml(item.productId)}" data-delta="-1">-</button>
                    <strong style="font-size:0.82rem;">${item.qty}</strong>
                    <button type="button" class="qty-btn" data-action="menu-qty" data-product-id="${escapeHtml(item.productId)}" data-delta="1">+</button>
                  </div>
                </div>
                <strong>${formatRupiah(item.harga * item.qty)}</strong>
              </div>
            `
              )
              .join('')}
          </div>

          <div class="paper-well stack-sm" style="gap:5px;font-size:0.86rem;">
            <div class="row-between"><span class="text-muted">Pemesan</span><strong>${escapeHtml(profile.nama)}</strong></div>
            <div class="row-between"><span class="text-muted">Layanan</span><strong>${escapeHtml(selectedTableLabel)}</strong></div>
            <div class="row-between"><span class="text-muted">Pembayaran</span><strong>${escapeHtml(PAYMENT_METHOD_LABELS[checkoutDraft.paymentChannel] || '')}</strong></div>
          </div>

          <div class="row-between">
            <strong>Total</strong>
            <strong class="font-display" style="font-size:1.45rem;color:var(--cobalt-deep);">${formatRupiah(total)}</strong>
          </div>

          <button type="button" class="btn btn-lg btn-primary btn-block" data-action="place-order">
            Buat pesanan
          </button>
          <p class="text-soft" style="font-size:0.78rem;text-align:center;">
            ${
              checkoutDraft.paymentChannel === 'tunai'
                ? 'Pesanan langsung masuk antrean toko. Bayar tunai di kasir.'
                : 'Instruksi QRIS / rekening bank dan unggah bukti tampil setelah pesanan dibuat.'
            }
          </p>
        </aside>
      </div>
    </div>
  `;

  return renderPublicShell('/checkout', html);
}

// ==========================================================================
// 4.8 RIWAYAT & ULASAN (/orders)
// ==========================================================================
export function renderOrdersPage({ tab = 'active', openReviewOrderId = null } = {}) {
  const state = getState();
  const profile = getCurrentProfile();

  if (!profile) {
    return renderPublicShell(
      '/orders',
      `<div class="container page-section">
        <div class="paper-panel stack-md" style="max-width:540px;margin:auto;text-align:center;padding:34px;">
          <h1 class="font-display" style="font-size:1.45rem;color:var(--cobalt-deep);">Riwayat &amp; Status Pesanan</h1>
          <p class="text-muted">Masuk dengan nomor WhatsApp untuk memantau antrean pesanan, mengunggah bukti bayar, dan memberi ulasan.</p>
          <div class="row-wrap" style="justify-content:center;">
            <a href="#/login?redirect=/orders" class="btn btn-primary">Masuk Sekarang</a>
            <button type="button" class="btn btn-paper" data-action="demo-login" data-role="customer" data-redirect="/orders">Masuk Akun Demo (Rina)</button>
          </div>
        </div>
      </div>`
    );
  }

  const allOrders = fetchMyOrders();
  const activeOrders = allOrders.filter((o) => !['completed', 'rejected', 'cancelled'].includes(o.status_pesanan));
  const finishedOrders = allOrders.filter((o) => ['completed', 'rejected', 'cancelled'].includes(o.status_pesanan));
  const list = tab === 'finished' ? finishedOrders : activeOrders;

  const steps = ['placed', 'confirmed', 'preparing', 'ready', 'completed'];

  const paymentDeadline = (ord) => {
    const iso = ord.payment_due_at || ord.payment?.expires_at;
    if (!iso) return null;
    const due = new Date(iso);
    if (Number.isNaN(due.getTime())) return null;
    return { iso, remainingMs: due.getTime() - Date.now(), expired: due.getTime() <= Date.now() };
  };

  const renderOrderCard = (ord) => {
    const payStatus = ord.status_bayar;
    const payBadgeCls =
      payStatus === 'paid'
        ? 'badge-ok'
        : payStatus === 'waiting_confirmation'
        ? 'badge-warn'
        : payStatus === 'failed' || payStatus === 'expired'
        ? 'badge-err'
        : 'badge-warn';

    const needsDigitalPayment =
      ['qris', 'transfer'].includes(ord.payment?.metode) &&
      ['unpaid', 'failed'].includes(payStatus) &&
      !['rejected', 'cancelled', 'completed'].includes(ord.status_pesanan);

    const isCancelledOrRejected = ['rejected', 'cancelled'].includes(ord.status_pesanan);
    const curStepIdx = steps.indexOf(ord.status_pesanan);
    const payInfo = ord.paymentInfo || getStorePaymentInfo(ord.store_id);
    const deadline = paymentDeadline(ord);

    const serviceBadge =
      ord.mode_layanan === 'dine_in'
        ? ord.table_nomor
          ? `Dine-in · Meja ${ord.table_nomor}`
          : `Dine-in · a.n. ${ord.nama_pelanggan}`
        : `${SERVICE_MODE_LABELS[ord.mode_layanan] || ord.mode_layanan}${ord.waktu_ambil ? ` · ${formatTimeOnly(ord.waktu_ambil)}` : ''}`;

    const showReviewForm = openReviewOrderId === ord.id && ord.status_pesanan === 'completed' && !ord.review;

    return `
      <article class="paper-panel stack-md">
        <div class="row-between">
          <div class="row-wrap" style="gap:10px;">
            <span class="mono-code" style="font-size:1.15rem;color:var(--cobalt-deep);">#${escapeHtml(ord.kode)}</span>
            <a href="#/store/${escapeHtml(ord.store?.slug || '')}" style="font-weight:800;">${escapeHtml(ord.store?.nama || 'Toko')}</a>
            <span class="badge badge-cobalt">${escapeHtml(serviceBadge)}</span>
            ${ord.nomor_antrean ? `<span class="badge badge-muted">Antrean A-${String(ord.nomor_antrean).padStart(2, '0')}</span>` : ''}
          </div>
          <div class="row-wrap" style="gap:6px;">
            <span class="badge ${ord.status_pesanan === 'completed' ? 'badge-ok' : isCancelledOrRejected ? 'badge-err' : 'badge-cobalt'}">
              ${escapeHtml(ORDER_STATUS_LABELS[ord.status_pesanan] || ord.status_pesanan)}
            </span>
            <span class="badge ${payBadgeCls}">
              ${escapeHtml(PAYMENT_METHOD_LABELS[ord.payment?.metode] || 'Tunai')} &bull; ${escapeHtml(PAYMENT_STATUS_LABELS[payStatus] || payStatus)}
            </span>
          </div>
        </div>

        <div class="text-soft" style="font-size:0.8rem;">
          Dibuat: ${escapeHtml(formatDateTimeId(ord.created_at))}
        </div>

        ${
          isCancelledOrRejected
            ? `
              <div class="notice-banner is-err">
                <strong>Pesanan ${escapeHtml(ORDER_STATUS_LABELS[ord.status_pesanan])}</strong>
                <span>${ord.alasan_tolak ? `Alasan: ${escapeHtml(ord.alasan_tolak)}` : ''}</span>
              </div>
            `
            : `
              <div class="stepper" aria-label="Status pesanan">
                ${steps
                  .map((st, idx) => {
                    const done = idx < curStepIdx;
                    const cur = idx === curStepIdx;
                    return `
                      <div class="step-node ${done ? 'is-done' : cur ? 'is-current' : ''}">
                        <span class="step-dot">${done || cur ? ICONS.check : idx + 1}</span>
                        <span>${ORDER_STATUS_LABELS[st]}</span>
                      </div>
                    `;
                  })
                  .join('')}
              </div>
            `
        }

        ${
          ord.quick_messages && ord.quick_messages.length > 0
            ? `
              <div class="notice-banner is-warn">
                <div>
                  <strong>Pesan dari toko:</strong>
                  ${ord.quick_messages.map((m) => `<div>"${escapeHtml(m.isi)}" <small class="text-soft">(${escapeHtml(formatTimeOnly(m.created_at))})</small></div>`).join('')}
                </div>
              </div>
            `
            : ''
        }

        ${
          payStatus === 'failed' && ord.payment?.alasan_bukti_ditolak
            ? `
              <div class="notice-banner is-err">
                <div>
                  <strong>Bukti bayar ditolak toko:</strong> ${escapeHtml(ord.payment.alasan_bukti_ditolak)}.
                  Silakan unggah ulang bukti pembayaran yang sesuai di bawah.
                </div>
              </div>
            `
            : ''
        }

        ${
          payStatus === 'expired'
            ? `
              <div class="notice-banner is-err">
                <div>
                  <strong>Pembayaran kedaluwarsa.</strong>
                  Batas waktu pembayaran habis sehingga pesanan dibatalkan otomatis dan stok dikembalikan.
                  Silakan buat pesanan baru.
                </div>
              </div>
            `
            : ''
        }

        ${
          deadline && payStatus === 'unpaid'
            ? `
              <div class="notice-banner ${deadline.expired ? 'is-err' : 'is-warn'}">
                <div>
                  <strong>${deadline.expired ? 'Batas waktu pembayaran sudah lewat.' : 'Batas waktu pembayaran'}:</strong>
                  ${escapeHtml(formatDateTimeId(deadline.iso))} WIB.
                  ${deadline.expired ? 'Pesanan akan dibatalkan otomatis.' : 'Unggah bukti sebelum tenggat agar pesanan diproses.'}
                </div>
              </div>
            `
            : ''
        }

        ${
          needsDigitalPayment
            ? `
              <div class="paper-well stack-md" style="background:var(--warn-bg);border-color:var(--warn-border);">
                <div class="row-between">
                  <strong style="color:var(--warn-ink);">Bayar sekarang &bull; ${escapeHtml(PAYMENT_METHOD_LABELS[ord.payment.metode])}</strong>
                  <strong class="font-display" style="font-size:1.3rem;color:var(--cobalt-deep);">${formatRupiah(ord.total)}</strong>
                </div>
                <div class="row-wrap" style="gap:18px;align-items:flex-start;">
                  ${
                    ord.payment.metode === 'qris'
                      ? `
                        <div style="background:var(--paper-card);padding:8px;border-radius:10px;border:var(--border-subtle);">
                          ${
                            payInfo?.qris_url
                              ? `<img src="${escapeHtml(payInfo.qris_url)}" alt="QRIS Toko" style="width:140px;height:140px;object-fit:contain;" />`
                              : `<span class="text-muted" style="font-size:0.8rem;">QRIS belum tersedia</span>`
                          }
                        </div>
                        <div class="stack-sm" style="flex:1;min-width:210px;">
                          <div><strong>Merchant:</strong> ${escapeHtml(payInfo?.nama_merchant || ord.store?.nama)}</div>
                          <p class="text-muted" style="font-size:0.84rem;">Scan QRIS dan ketik nominal tepat sesuai total: <strong>${formatRupiah(ord.total)}</strong>.</p>
                        </div>
                      `
                      : `
                        <div class="stack-sm" style="flex:1;min-width:220px;">
                          <div><strong>Bank:</strong> ${escapeHtml(payInfo?.bank || '-')}</div>
                          <div class="row-wrap">
                            <strong>No. Rekening: <span class="mono-code">${escapeHtml(payInfo?.no_rekening || '-')}</span></strong>
                            ${payInfo?.no_rekening ? `<button type="button" class="btn btn-sm btn-outline" data-action="copy-text" data-text="${escapeHtml(payInfo.no_rekening)}">${ICONS.copy} Salin</button>` : ''}
                          </div>
                          <div><strong>Atas Nama:</strong> ${escapeHtml(payInfo?.atas_nama || '-')}</div>
                        </div>
                      `
                  }
                  <div class="stack-sm" style="min-width:230px;">
                    ${
                      deadline?.expired
                        ? `<span class="badge badge-err">Tenggat lewat</span>
                           <span class="text-muted" style="font-size:0.76rem;">Pesanan akan dibatalkan otomatis. Silakan buat pesanan baru.</span>`
                        : `<label class="btn btn-primary" style="cursor:pointer;">
                             ${ICONS.upload} <span>Unggah bukti bayar (JPG/PNG)</span>
                             <input type="file" accept="image/jpeg,image/png,image/webp" class="sr-only" data-action="upload-payment-proof" data-order-id="${escapeHtml(ord.id)}" />
                           </label>
                           <span class="text-muted" style="font-size:0.76rem;">Maks. 2 MB. Status berubah menjadi Menunggu konfirmasi.</span>`
                    }
                  </div>
                </div>
              </div>
            `
            : ''
        }

        <div class="row-between" style="border-top:1px solid var(--border-line);padding-top:10px;">
          <div style="font-size:0.88rem;">
            ${ord.items.map((it) => `${it.qty}&times; ${escapeHtml(it.nama_snapshot)}`).join(', ')}
            ${ord.catatan ? `<div class="text-soft" style="font-size:0.8rem;">Catatan: "${escapeHtml(ord.catatan)}"</div>` : ''}
            <div style="margin-top:4px;"><strong>Total: ${formatRupiah(ord.total)}</strong></div>
          </div>

          <div class="row-wrap">
            ${
              !isCancelledOrRejected
                ? `<button type="button" class="btn btn-sm btn-primary" data-action="show-pickup-qr" data-order-id="${escapeHtml(ord.id)}">${ICONS.qr} Tampilkan kode / QR</button>`
                : ''
            }
            ${
              ord.status_pesanan === 'completed' && !ord.review
                ? `<button type="button" class="btn btn-sm btn-paper" data-action="toggle-review-form" data-order-id="${escapeHtml(ord.id)}">Beri ulasan</button>`
                : ord.review
                ? `<span class="badge badge-ok">Sudah diulas (${ord.review.rating}★)</span>`
                : ''
            }
          </div>
        </div>

        ${
          showReviewForm
            ? `
              <form class="paper-well stack-sm" style="border:1.5px dashed var(--warn-border);background:var(--warn-bg);" data-action="submit-review-form" data-order-id="${escapeHtml(ord.id)}" data-store-id="${escapeHtml(ord.store_id)}">
                <strong>Beri ulasan untuk ${escapeHtml(ord.store?.nama || '')}</strong>
                <div class="row-wrap">
                  <span style="font-size:0.85rem;font-weight:700;">Rating wajib (1–5):</span>
                  <div class="star-picker" data-star-picker="${escapeHtml(ord.id)}">
                    ${[1, 2, 3, 4, 5]
                      .map(
                        (v) => `<button type="button" class="star-btn is-on" data-action="pick-star" data-val="${v}" aria-label="${v} bintang">${ICONS.starFilled}</button>`
                      )
                      .join('')}
                  </div>
                  <input type="hidden" name="rating" value="5" />
                </div>
                <textarea name="komentar" class="textarea" placeholder="Tulis komentar pengalaman makan atau layanan (opsional)..."></textarea>
                <div class="row-between">
                  <span class="text-muted" style="font-size:0.78rem;">Satu ulasan per pesanan selesai.</span>
                  <button type="submit" class="btn btn-sm btn-primary">Kirim ulasan</button>
                </div>
              </form>
            `
            : ''
        }
      </article>
    `;
  };

  const html = `
    <div class="container page-section stack-lg">
      <div class="row-between">
        <div>
          <span class="manga-chapter-kicker"><span class="manga-chapter-num">ANTREAN</span> LACAK REAL-TIME</span>
          <h1 class="font-display" style="font-size:1.55rem;color:var(--ink);">Pesanan Saya</h1>
          <p class="text-muted" style="font-size:0.88rem;">Pantau status antrean, selesaikan pembayaran QRIS/Transfer, dan tulis ulasan.</p>
        </div>

        ${
          !state.pushEnabled
            ? `<button type="button" class="btn btn-sm btn-paper" data-action="enable-push">${ICONS.bell} Aktifkan Notifikasi Push</button>`
            : `<span class="badge badge-ok">${ICONS.bell} Notifikasi aktif</span>`
        }
      </div>

      <div class="tab-strip">
        <button type="button" class="tab-pill ${tab === 'active' ? 'is-active' : ''}" data-action="orders-tab" data-tab="active">Aktif (${activeOrders.length})</button>
        <button type="button" class="tab-pill ${tab === 'finished' ? 'is-active' : ''}" data-action="orders-tab" data-tab="finished">Selesai / Riwayat (${finishedOrders.length})</button>
      </div>

      ${
        list.length > 0
          ? `<div class="stack-md">${list.map(renderOrderCard).join('')}</div>`
          : `
            <div class="paper-panel stack-sm" style="text-align:center;padding:34px;">
              <strong>Belum ada pesanan di tab ini.</strong>
              <p class="text-muted" style="font-size:0.88rem;">Jelajahi kedai dan foodcourt untuk mulai memesan.</p>
              <div><a href="#/kedai" class="btn btn-primary">Jelajahi Kedai</a></div>
            </div>
          `
      }
    </div>
  `;

  return renderPublicShell('/orders', html);
}
