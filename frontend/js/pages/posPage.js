/**
 * pages/posPage.js — Cashier / POS Terminal (/pos)
 * PIN-locked with owner-password exit, optimized for fast desktop & mobile daily usage.
 */

import { MERCHANT_MINI_ART, POS_ART, getFoodArtForCategory } from '../foodArt.js';
import { ICONS } from '../icons.js';
import { getState } from '../state.js';
import {
  fetchOwnerProducts,
  fetchStoreOrders,
  getCurrentProfile,
  getStoreReport,
  getStorePaymentInfo,
  getStoreTablesForStore,
  storeUsesTables,
} from '../services/apiAdapter.js';
import { isLive } from '../services/liveBackend.js';
import { renderEmptyState } from '../components/feedback.js';
import { renderDailyBepProgress } from '../components/charts.js';
import { renderPublicShell, renderThemeToggleBtn } from '../components/shell.js';
import {
  PAYMENT_METHOD_LABELS,
  PAYMENT_STATUS_LABELS,
  SERVICE_MODE_LABELS,
  escapeHtml,
  formatRupiah,
  formatTimeOnly,
  resolveMediaUrl,
} from '../utils.js';

export const posFilterDraft = {
  search: '',
  category: 'all',
};

export function renderPosPage() {
  const profile = getCurrentProfile();
  if (!profile || profile.role !== 'owner' || !profile.store) {
    return renderPublicShell(
      '/pos',
      `<div class="container page-section">
        <div class="paper-panel paper-panel-accent-red stack-md" style="max-width:520px;margin:auto;text-align:center;padding:34px;">
          <h1 class="font-display" style="font-size:1.45rem;color:var(--ink);">Mode Kasir (POS)</h1>
          <p class="text-muted">Mode Kasir dibuka dari akun Pemilik UMKM yang sudah memiliki profil toko menggunakan PIN toko.</p>
          <div class="row-wrap" style="justify-content:center;">
            <a href="#/login?redirect=/pos" class="btn btn-primary">Masuk Pemilik</a>
            <button type="button" class="btn btn-yellow" data-action="demo-login" data-role="owner" data-redirect="/pos">Masuk Akun Demo (Budi)</button>
          </div>
        </div>
      </div>`
    );
  }

  const state = getState();
  const store = profile.store;

  if (state.session.posUnlockedStoreId !== store.id) {
    const isUnlocking = Boolean(state.submittingKeys['pos-pin-unlock-form']);
    return `
      <div class="pos-shell">
        <header class="pos-topbar">
          <div class="row-wrap">
            <span class="brand-mark">${ICONS.brand}</span>
            <strong>FINDINEER &bull; Mode Kasir</strong>
          </div>
          <a href="#/owner/dashboard" class="btn btn-sm btn-outline">Kembali ke Dashboard</a>
        </header>
        <div class="container page-section">
          <form id="pos-pin-unlock-form" class="paper-panel paper-panel-accent-red stack-md" style="max-width:420px;margin:40px auto;text-align:center;">
            <div style="margin:auto;">${MERCHANT_MINI_ART.pos}</div>
            <h1 class="font-display" style="font-size:1.4rem;color:var(--ink);">Masukkan PIN Mode Kasir</h1>
            <p class="text-muted" style="font-size:0.86rem;">Toko: <strong>${escapeHtml(store.nama)}</strong> (PIN bawaan demo: <code>1234</code>)</p>
            <input name="pin" type="password" inputmode="numeric" pattern="[0-9]{4,6}" maxlength="6" class="input" style="text-align:center;font-size:1.35rem;letter-spacing:0.3em;" placeholder="••••" required autofocus />
            <button type="submit" class="btn btn-lg btn-primary btn-block ${isUnlocking ? 'is-loading' : ''}" ${isUnlocking ? 'disabled' : ''}>
              ${isUnlocking ? '<span class="spinner-dot"></span> Memverifikasi…' : 'Buka Mode Kasir'}
            </button>
          </form>
        </div>
      </div>
    `;
  }

  const products = fetchOwnerProducts(store.id).filter((p) => p.aktif);
  const categories = ['all', ...new Set(products.map((p) => p.kategori))];
  const filteredProducts = products.filter((p) => {
    const mSearch = !posFilterDraft.search || p.nama.toLowerCase().includes(posFilterDraft.search.toLowerCase());
    const mCat = posFilterDraft.category === 'all' || p.kategori === posFilterDraft.category;
    return mSearch && mCat;
  });

  const isPublic = store.mode_toko === 'public';
  const onlineQueue = isPublic
    ? fetchStoreOrders(store.id).filter(
        (o) => o.sumber === 'online' && !['completed', 'rejected', 'cancelled'].includes(o.status_pesanan)
      )
    : [];

  const posCart = state.posCart;
  const total = posCart.items.reduce((s, i) => s + i.harga * i.qty, 0);
  // Backend create_pos_order supports tunai and qris in live mode
  const posMethods = isLive() ? ['tunai', 'qris'] : ['tunai', 'qris', 'transfer'];
  const enabledPayments = posMethods.filter((m) => store.metode_bayar_aktif?.[m]);
  if (!enabledPayments.includes(posCart.metodeBayar)) {
    posCart.metodeBayar = enabledPayments[0] || 'tunai';
  }

  const paymentInfo = getStorePaymentInfo(store.id) || {};
  const todayReport = getStoreReport(store.id, { period: 'today' });
  const usesTables = storeUsesTables(store);
  const tables = usesTables ? getStoreTablesForStore(store) : [];
  const cashReceived = posCart.uangDiterima !== '' && posCart.uangDiterima !== null ? Number(posCart.uangDiterima) : null;
  const cashShort = posCart.metodeBayar === 'tunai' && cashReceived !== null && cashReceived < total;
  const change = cashReceived !== null ? Math.max(0, cashReceived - total) : 0;
  const isSubmittingPos = Boolean(state.submittingKeys['pos-submit']);

  const renderOnlineQueueList = () => `
    <div class="paper-panel stack-md">
      <div class="row-between">
        <h2 style="font-size:1.08rem;">Antrean online (urut jam ambil / datang)</h2>
        <span class="badge badge-cobalt">${onlineQueue.length} aktif</span>
      </div>
      ${
        onlineQueue.length > 0
          ? `<div class="stack-sm">
              ${onlineQueue
                .map((o) => {
                  const payMethod = o.payment?.metode || 'tunai';
                  const payStatus = o.status_bayar;
                  return `
                    <div class="paper-well row-between" style="padding:12px 14px;">
                      <div class="row-wrap" style="gap:12px;">
                        <strong class="font-display" style="font-size:1.22rem;color:var(--tomato-deep);min-width:46px;">
                          A-${String(o.nomor_antrean || 0).padStart(2, '0')}
                        </strong>
                        <div>
                          <div>
                            <strong class="mono-code">#${escapeHtml(o.kode)}</strong> &bull;
                            ${escapeHtml(SERVICE_MODE_LABELS[o.mode_layanan] || o.mode_layanan)}
                            ${o.table_nomor ? `Meja ${o.table_nomor}` : o.waktu_ambil ? formatTimeOnly(o.waktu_ambil) : `a.n. ${escapeHtml(o.nama_pelanggan)}`}
                          </div>
                          <div class="row-wrap" style="margin-top:4px;gap:6px;">
                            <span class="badge ${payStatus === 'paid' ? 'badge-ok' : 'badge-warn'}">
                              ${escapeHtml(PAYMENT_METHOD_LABELS[payMethod])} &bull; ${escapeHtml(PAYMENT_STATUS_LABELS[payStatus])}
                            </span>
                            <strong>${formatRupiah(o.total)}</strong>
                          </div>
                        </div>
                      </div>
                      <div class="row-wrap">
                        ${
                          ['qris', 'transfer'].includes(payMethod) && payStatus !== 'paid' && o.payment?.bukti_url
                            ? `<button type="button" class="btn btn-sm btn-outline" data-action="owner-view-proof" data-order-id="${escapeHtml(o.id)}">Lihat bukti</button>
                               <button type="button" class="btn btn-sm btn-ok" data-action="owner-confirm-payment" data-order-id="${escapeHtml(o.id)}">Konfirmasi lunas</button>`
                            : payMethod === 'tunai' && payStatus !== 'paid'
                            ? `<button type="button" class="btn btn-sm btn-ok" data-action="owner-confirm-payment" data-order-id="${escapeHtml(o.id)}">Tandai lunas</button>`
                            : ''
                        }
                      </div>
                    </div>
                  `;
                })
                .join('')}
            </div>`
          : `<p class="text-muted">Belum ada antrean pesanan online saat ini.</p>`
      }
    </div>
  `;

  return `
    <div class="pos-shell">
      <header class="pos-topbar">
        <div class="row-wrap" style="gap:12px;">
          <span class="brand-mark">${ICONS.cashier}</span>
          <div>
            <strong style="font-size:1rem;">FINDINEER POS &bull; ${escapeHtml(store.nama)}</strong>
            <div style="font-size:0.74rem;color:var(--butter);">Mode Kasir Aktif (${store.mode_toko === 'public' ? 'Public Store' : 'Private POS'})</div>
          </div>
        </div>

        <div class="row-wrap" style="gap:8px;">
          ${renderThemeToggleBtn({ darkSurface: true })}
          <button type="button" class="btn btn-sm ${state.posTab === 'register' ? 'btn-yellow' : 'btn-outline'}" data-action="pos-tab" data-tab="register">Kasir</button>
          ${
            isPublic
              ? `<button type="button" class="btn btn-sm ${state.posTab === 'queue' ? 'btn-yellow' : 'btn-outline'}" data-action="pos-tab" data-tab="queue">Antrean online (${onlineQueue.length})</button>`
              : ''
          }
          <button type="button" class="btn btn-sm btn-danger-outline" data-action="pos-exit-modal">
            ${ICONS.lock} Keluar ke Dashboard
          </button>
        </div>
      </header>

      <div class="container page-section" style="padding-bottom:0;">
        ${renderDailyBepProgress(todayReport.labaKotor, todayReport.totalMonthlyExpenses)}
      </div>

      ${
        state.posTab === 'queue' && isPublic
          ? `<div class="container page-section">${renderOnlineQueueList()}</div>`
          : `
            <div class="pos-workspace">
              <div class="stack-md">
                <div class="paper-panel stack-sm" style="padding:14px;">
                  <div class="row-wrap">
                    <div class="search-bar-wrap">
                      ${ICONS.search}
                      <input type="search" id="pos-search-input" class="input search-bar-input" placeholder="Cari produk cepat..." value="${escapeHtml(posFilterDraft.search)}" data-action="pos-search" />
                    </div>
                  </div>
                  <div class="chip-row">
                    ${categories
                      .map(
                        (c) => `<button type="button" class="chip ${posFilterDraft.category === c ? 'is-active' : ''}" data-action="pos-cat" data-cat="${escapeHtml(c)}">${c === 'all' ? 'Semua' : escapeHtml(c)}</button>`
                      )
                      .join('')}
                  </div>
                </div>

                ${
                  filteredProducts.length > 0
                    ? `
                      <div class="pos-tile-grid">
                        ${filteredProducts
                          .map((p) => {
                            const out = p.stok <= 0;
                            const low = !out && p.stok <= (p.ambang_stok ?? 5);
                            const imgUrl = resolveMediaUrl(p.foto_url);
                            const qtyInTicket = posCart.items.find((i) => i.productId === p.id)?.qty || 0;
                            return `
                              <button type="button" class="pos-tile" ${out ? 'disabled' : ''} data-action="pos-add" data-product-id="${escapeHtml(p.id)}">
                                <div class="pos-tile-thumb" style="position:relative;">
                                  ${
                                    imgUrl
                                      ? `<img src="${escapeHtml(imgUrl)}" alt="${escapeHtml(p.nama)}" loading="lazy" onerror="this.style.display='none';" />`
                                      : getFoodArtForCategory(store.kategori, p.nama)
                                  }
                                  ${qtyInTicket > 0 ? `<span class="badge badge-cobalt-solid" style="position:absolute;top:6px;right:6px;">${qtyInTicket}x</span>` : ''}
                                </div>
                                <div>
                                  <div style="font-weight:800;font-size:0.88rem;line-height:1.25;">${escapeHtml(p.nama)}</div>
                                  <div class="row-between" style="margin-top:4px;">
                                    <strong class="text-cobalt" style="font-size:0.88rem;">${formatRupiah(p.harga)}</strong>
                                    ${out ? `<span class="badge badge-err">Habis</span>` : low ? `<span class="badge badge-warn">Sisa ${p.stok}</span>` : `<span class="text-soft" style="font-size:0.72rem;">Stok ${p.stok}</span>`}
                                  </div>
                                </div>
                              </button>
                            `;
                          })
                          .join('')}
                      </div>
                    `
                    : renderEmptyState({
                        title: 'Produk tidak ditemukan',
                        description: 'Tambahkan menu aktif di Produk & Stok atau ubah kata kunci pencarian kasir.',
                        artHtml: MERCHANT_MINI_ART.pos,
                      })
                }

                ${isPublic ? renderOnlineQueueList() : ''}
              </div>

              <aside class="paper-panel paper-panel-accent-yellow sticky-aside stack-md">
                <div class="row-between">
                  <div class="row-wrap" style="gap:10px;">
                    <div class="cartoon-mini-svg" style="width:38px;height:32px;">${MERCHANT_MINI_ART.pos}</div>
                    <h2 class="font-display" style="font-size:1.25rem;color:var(--ink);">Transaksi baru</h2>
                  </div>
                  ${posCart.items.length > 0 ? `<button type="button" class="btn btn-sm btn-outline" data-action="pos-clear">Reset</button>` : ''}
                </div>

                <div class="row-wrap">
                  <button type="button" class="chip ${posCart.modeLayanan === 'dine_in' ? 'is-active' : ''}" data-action="pos-mode" data-mode="dine_in">Dine-in</button>
                  <button type="button" class="chip ${posCart.modeLayanan === 'take_away' ? 'is-active' : ''}" data-action="pos-mode" data-mode="take_away">Take away</button>
                </div>

                ${
                  posCart.modeLayanan === 'dine_in' && usesTables && tables.length > 0
                    ? `<div class="field">
                        <label class="field-label" for="pos-tbl">Nomor Meja</label>
                        <select id="pos-tbl" class="select" data-action="pos-table">
                          <option value="">Tanpa meja / Pilih meja</option>
                          ${tables.map((t) => `<option value="${t.nomor}" ${String(posCart.tableId) === String(t.nomor) ? 'selected' : ''}>Meja ${t.nomor}</option>`).join('')}
                        </select>
                      </div>`
                    : `<div class="field">
                        <label class="field-label" for="pos-cust">Nama pelanggan (opsional)</label>
                        <input id="pos-cust" class="input" value="${escapeHtml(posCart.namaPelanggan)}" data-action="pos-cust-name" />
                      </div>`
                }

                ${
                  posCart.items.length > 0
                    ? `<div class="stack-sm">
                        ${posCart.items
                          .map(
                            (it) => `
                          <div class="row-between" style="padding-bottom:6px;border-bottom:1px solid var(--sand-line);">
                            <div style="flex:1;min-width:0;">
                              <div style="font-weight:700;font-size:0.88rem;">${escapeHtml(it.nama)}</div>
                              <div class="qty-control" style="margin-top:4px;">
                                <button type="button" class="qty-btn" data-action="pos-qty" data-product-id="${escapeHtml(it.productId)}" data-delta="-1">-</button>
                                <strong style="font-size:0.82rem;">${it.qty}</strong>
                                <button type="button" class="qty-btn" data-action="pos-qty" data-product-id="${escapeHtml(it.productId)}" data-delta="1">+</button>
                              </div>
                            </div>
                            <strong>${formatRupiah(it.harga * it.qty)}</strong>
                          </div>
                        `
                          )
                          .join('')}
                      </div>`
                    : `<div class="paper-well stack-sm" style="text-align:center;padding:16px;align-items:center;">
                        <div>${POS_ART.emptyTicket}</div>
                        <span class="text-muted" style="font-size:0.84rem;">Ketuk menu di kiri untuk mulai mencatat.</span>
                      </div>`
                }

                <div class="row-between" style="border-top:1.5px solid var(--sand-line);padding-top:10px;">
                  <strong>Total</strong>
                  <strong id="pos-ticket-total" class="font-display" style="font-size:1.6rem;color:var(--tomato-deep);">${formatRupiah(total)}</strong>
                </div>

                <div class="stack-sm">
                  <span class="field-label">Metode bayar (aktif di toko)</span>
                  <div class="chip-row">
                    ${enabledPayments
                      .map(
                        (pm) => `<button type="button" class="chip ${posCart.metodeBayar === pm ? 'is-active' : ''}" data-action="pos-pm" data-pm="${pm}">${pm === 'tunai' ? 'Tunai' : pm === 'qris' ? 'QRIS' : 'Transfer'}</button>`
                      )
                      .join('')}
                  </div>
                </div>

                ${
                  posCart.metodeBayar === 'tunai'
                    ? `
                      <div class="paper-well stack-sm">
                        <div class="row-between">
                          <label for="pos-cash" style="font-size:0.84rem;font-weight:700;">Uang diterima</label>
                          <div class="row-wrap" style="gap:4px;">
                            <button type="button" class="btn btn-sm btn-outline" data-action="pos-cash-preset" data-val="${total}">Pas</button>
                            <button type="button" class="btn btn-sm btn-outline" data-action="pos-cash-preset" data-val="50000">50rb</button>
                            <button type="button" class="btn btn-sm btn-outline" data-action="pos-cash-preset" data-val="100000">100rb</button>
                          </div>
                        </div>
                        <input id="pos-cash" type="number" class="input" placeholder="${total}" value="${escapeHtml(posCart.uangDiterima)}" data-action="pos-cash-input" />
                        ${
                          cashShort
                            ? `<div class="text-err" style="font-size:0.82rem;font-weight:700;">Uang diterima kurang ${formatRupiah(total - cashReceived)}</div>`
                            : `<div class="row-between" style="font-size:0.9rem;">
                                <span>Kembalian:</span>
                                <strong class="text-ok">${formatRupiah(change)}</strong>
                              </div>`
                        }
                      </div>
                    `
                    : posCart.metodeBayar === 'qris'
                    ? `
                      <div class="paper-well row-wrap" style="align-items:center;">
                        ${paymentInfo.qris_url ? `<img src="${escapeHtml(paymentInfo.qris_url)}" alt="QRIS" style="width:88px;height:88px;background:#FFFFFF;border:var(--border-subtle);padding:4px;border-radius:8px;" />` : ''}
                        <div class="stack-sm" style="flex:1;">
                          <div style="font-size:0.82rem;">Tunjukkan QRIS ke pelanggan. Nominal: <strong>${formatRupiah(total)}</strong></div>
                          <label class="checkbox-row">
                            <input type="checkbox" ${posCart.confirmedDigital ? 'checked' : ''} data-action="pos-confirm-digital" />
                            <span><strong>Sudah dibayar</strong> (dana masuk)</span>
                          </label>
                        </div>
                      </div>
                    `
                    : `
                      <div class="paper-well stack-sm">
                        <div style="font-size:0.84rem;"><strong>${escapeHtml(paymentInfo.bank || '-')}</strong> &bull; ${escapeHtml(paymentInfo.no_rekening || '-')} a.n. ${escapeHtml(paymentInfo.atas_nama || '-')}</div>
                        <label class="checkbox-row">
                          <input type="checkbox" ${posCart.confirmedDigital ? 'checked' : ''} data-action="pos-confirm-digital" />
                          <span><strong>Sudah dibayar</strong> (mutasi masuk)</span>
                        </label>
                      </div>
                    `
                }

                <button
                  type="button"
                  class="btn btn-lg btn-primary btn-block ${isSubmittingPos ? 'is-loading' : ''}"
                  ${isSubmittingPos || posCart.items.length === 0 || cashShort || (posCart.metodeBayar !== 'tunai' && !posCart.confirmedDigital) ? 'disabled' : ''}
                  data-action="pos-submit"
                >
                  ${isSubmittingPos ? '<span class="spinner-dot"></span> Mencatat transaksi…' : 'Bayar &amp; tampilkan struk'}
                </button>
                <span class="text-soft" style="font-size:0.74rem;text-align:center;">Tercatat sebagai sumber "kasir", stok berkurang otomatis &amp; masuk laporan.</span>
              </aside>
            </div>
          `
      }
    </div>
  `;
}
