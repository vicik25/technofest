/**
 * pages/ordersPage.js — Customer Order History, Payment Proof Upload & Reviews (/orders)
 */

import { ICONS } from '../icons.js';
import { CARTOON_SCENES, getOrderStatusCartoonArt } from '../foodArt.js';
import { getState } from '../state.js';
import {
  fetchMyOrders,
  getCurrentProfile,
  getStorePaymentInfo,
} from '../services/apiAdapter.js';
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
import { renderEmptyState } from '../components/feedback.js';
import { renderPublicShell } from '../components/shell.js';

export function renderOrdersPage({ tab = 'active', openReviewOrderId = null } = {}) {
  const state = getState();
  const profile = getCurrentProfile();

  if (!profile) {
    return renderPublicShell(
      '/orders',
      `<div class="container page-section">
        <div class="paper-panel paper-panel-accent-red stack-md" style="max-width:540px;margin:auto;text-align:center;padding:34px;">
          <h1 class="font-display" style="font-size:1.45rem;color:var(--ink);">Riwayat &amp; Status Pesanan</h1>
          <p class="text-muted">Masuk dengan nomor WhatsApp untuk memantau antrean pesanan, mengunggah bukti bayar, dan memberi ulasan.</p>
          <div class="row-wrap" style="justify-content:center;">
            <a href="#/login?redirect=/orders" class="btn btn-primary">Masuk Sekarang</a>
            <button type="button" class="btn btn-yellow" data-action="demo-login" data-role="customer" data-redirect="/orders">Masuk Akun Demo (Rina)</button>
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
    const isUploadingProof = Boolean(state.submittingKeys[`proof-${ord.id}`]);

    const serviceBadge =
      ord.mode_layanan === 'dine_in'
        ? ord.table_nomor
          ? `Dine-in · Meja ${ord.table_nomor}`
          : `Dine-in · a.n. ${ord.nama_pelanggan}`
        : `${SERVICE_MODE_LABELS[ord.mode_layanan] || ord.mode_layanan}${ord.waktu_ambil ? ` · ${formatTimeOnly(ord.waktu_ambil)}` : ''}`;

    const showReviewForm = openReviewOrderId === ord.id && ord.status_pesanan === 'completed' && !ord.review;

    return `
      <article class="paper-panel reveal-card stack-md ${ord.status_pesanan === 'completed' ? 'order-card-accent-done' : 'order-card-accent-active'}" style="padding:20px 22px;">
        <div class="row-between" style="align-items:flex-start;">
          <div class="row-wrap" style="gap:12px;align-items:flex-start;">
            <div class="order-status-cartoon" title="${escapeHtml(ORDER_STATUS_LABELS[ord.status_pesanan] || ord.status_pesanan)}">
              ${getOrderStatusCartoonArt(ord.status_pesanan)}
            </div>
            <div class="stack-sm" style="gap:4px;">
              <div class="row-wrap" style="gap:8px;">
                <span class="mono-code" style="font-size:1.08rem;font-weight:700;color:var(--tomato-deep);">#${escapeHtml(ord.kode)}</span>
                <a href="#/store/${escapeHtml(ord.store?.slug || '')}" style="font-weight:800;font-size:1.02rem;color:var(--ink);">${escapeHtml(ord.store?.nama || 'Toko')}</a>
              </div>
              <div class="row-wrap text-muted" style="font-size:0.8rem;gap:8px;">
                <span>${escapeHtml(serviceBadge)}</span>
                ${ord.nomor_antrean ? `<span>&bull; <strong>Antrean A-${String(ord.nomor_antrean).padStart(2, '0')}</strong></span>` : ''}
                <span>&bull; ${escapeHtml(formatDateTimeId(ord.created_at))}</span>
              </div>
            </div>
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
          ord.payment?.alasan_bukti_ditolak && payStatus !== 'paid' && payStatus !== 'waiting_confirmation'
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
                </div>
              </div>
            `
            : ''
        }

        ${
          deadline && payStatus === 'unpaid' && !isCancelledOrRejected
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
              <div class="paper-well stack-md" style="background:var(--butter-soft);border-color:var(--ink);">
                <div class="row-between">
                  <strong style="color:var(--warn-ink);">Bayar sekarang &bull; ${escapeHtml(PAYMENT_METHOD_LABELS[ord.payment.metode])}</strong>
                  <strong class="font-display" style="font-size:1.3rem;color:var(--tomato-deep);">${formatRupiah(ord.total)}</strong>
                </div>
                <div class="row-wrap" style="gap:18px;align-items:flex-start;">
                  ${
                    ord.payment.metode === 'qris'
                      ? `
                        <div style="background:var(--cream-card);padding:8px;border-radius:10px;border:var(--border-subtle);">
                          ${
                            payInfo?.qris_url
                              ? `<img src="${escapeHtml(payInfo.qris_url)}" alt="QRIS Toko" style="width:140px;height:140px;object-fit:contain;" />`
                              : `<span class="text-muted" style="font-size:0.8rem;">QRIS belum tersedia</span>`
                          }
                        </div>
                        <div class="stack-sm" style="flex:1;min-width:210px;">
                          <div><strong>Merchant:</strong> ${escapeHtml(payInfo?.nama_merchant || ord.store?.nama)}</div>
                          <p class="text-muted" style="font-size:0.84rem;">Scan QRIS &amp; masukkan nominal <strong>${formatRupiah(ord.total)}</strong>.</p>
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
                        : `<label class="btn btn-primary ${isUploadingProof ? 'is-loading' : ''}" style="cursor:pointer;">
                             ${isUploadingProof ? '<span class="spinner-dot"></span> <span>Mengunggah bukti…</span>' : `${ICONS.upload} <span>Unggah bukti bayar (JPG/PNG)</span>`}
                             <input type="file" accept="image/jpeg,image/png,image/webp" class="sr-only" ${isUploadingProof ? 'disabled' : ''} data-action="upload-payment-proof" data-order-id="${escapeHtml(ord.id)}" />
                           </label>
                           <span class="text-muted" style="font-size:0.76rem;">Maks. 2 MB (JPG/PNG).</span>`
                    }
                  </div>
                </div>
              </div>
            `
            : ''
        }

        <div class="row-between" style="border-top:1px solid var(--sand-line);padding-top:10px;">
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
                ? `<button type="button" class="btn btn-sm btn-yellow" data-action="toggle-review-form" data-order-id="${escapeHtml(ord.id)}">Beri ulasan</button>`
                : ord.review
                ? `<span class="badge badge-ok">Sudah diulas (${ord.review.rating}★)</span>`
                : ''
            }
          </div>
        </div>

        ${
          showReviewForm
            ? `
              <form class="paper-well stack-sm" style="border:1.5px dashed var(--ink);background:var(--butter-soft);" data-action="submit-review-form" data-order-id="${escapeHtml(ord.id)}" data-store-id="${escapeHtml(ord.store_id)}">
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
    <section class="page-hero-red">
      <div class="container">
        <div class="page-hero-grid">
          <div class="stack-sm">
            <span class="badge badge-warn" style="align-self:flex-start;">ANTREAN &amp; STATUS REAL-TIME</span>
            <h1 class="font-display" style="font-size:clamp(1.6rem,3.3vw,2.25rem);color:var(--on-hero-text);line-height:1.12;">
              Pesanan Saya
            </h1>
            <p style="font-size:0.9rem;color:var(--on-hero-sub);max-width:44ch;">
              Pantau dapur, unggah bukti bayar, &amp; tunjukkan QR ambil.
            </p>
            <div class="row-wrap" style="padding-top:4px;">
              ${
                !state.pushEnabled
                  ? `<button type="button" class="btn btn-sm btn-yellow" data-action="enable-push">${ICONS.bell} Aktifkan Notifikasi</button>`
                  : `<span class="badge badge-ok">${ICONS.bell} Notifikasi aktif</span>`
              }
            </div>
          </div>

          <div class="page-hero-art-box">
            ${CARTOON_SCENES.orderKitchen}
          </div>
        </div>
      </div>
    </section>

    <div class="container page-section stack-lg">
      <div class="tab-strip">
        <button type="button" class="tab-pill ${tab === 'active' ? 'is-active' : ''}" data-action="orders-tab" data-tab="active">Aktif (${activeOrders.length})</button>
        <button type="button" class="tab-pill ${tab === 'finished' ? 'is-active' : ''}" data-action="orders-tab" data-tab="finished">Selesai / Riwayat (${finishedOrders.length})</button>
      </div>

      ${
        list.length > 0
          ? `<div class="stack-lg">${list.map(renderOrderCard).join('')}</div>`
          : renderEmptyState({
              title: 'Belum ada pesanan di tab ini.',
              description: 'Jelajahi kedai dan foodcourt lokal untuk mulai memesan makanan atau minuman.',
              ctaLabel: 'Jelajahi Kedai',
              ctaHref: '#/kedai',
              artHtml: CARTOON_SCENES.orderKitchen,
            })
      }
    </div>
  `;

  return renderPublicShell('/orders', html);
}
