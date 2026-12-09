/**
 * views/posAdminViews.js — Cashier / POS Mode (4.15) & Admin Dashboard (4.16)
 * Distinct operational shells per Rancangan revisi.docx
 */

import { ICONS, renderStars } from '../icons.js';
import { getFoodArtForCategory } from '../foodArt.js';
import { getState } from '../state.js';
import { isLive } from '../liveBackend.js';
import {
  fetchOwnerProducts,
  fetchStoreOrders,
  fetchVenues,
  getCurrentProfile,
  getStorePaymentInfo,
  getStoreTablesForStore,
} from '../apiAdapter.js';
import {
  CATEGORY_LABELS,
  PAYMENT_METHOD_LABELS,
  PAYMENT_STATUS_LABELS,
  SERVICE_MODE_LABELS,
  escapeHtml,
  formatDateTimeId,
  formatRupiah,
  formatTimeOnly,
} from '../utils.js';
import { renderAdminMobileDock, renderAssetLogo, renderPublicShell } from './components.js';

// ==========================================================================
// 4.15 POS / MODE KASIR (/pos) — PIN Protected & Owner-Password Exit
// ==========================================================================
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
        <div class="paper-panel stack-md" style="max-width:520px;margin:auto;text-align:center;padding:34px;">
          <h1 class="font-display" style="font-size:1.45rem;color:var(--cobalt-deep);">Mode Kasir (POS)</h1>
          <p class="text-muted">Mode Kasir dibuka dari akun Pemilik UMKM menggunakan PIN toko.</p>
          <div class="row-wrap" style="justify-content:center;">
            <a href="#/login?redirect=/pos" class="btn btn-primary">Masuk Pemilik</a>
            <button type="button" class="btn btn-paper" data-action="demo-login" data-role="owner" data-redirect="/pos">Masuk Akun Demo (Budi)</button>
          </div>
        </div>
      </div>`
    );
  }

  const state = getState();
  const store = profile.store;

  if (state.session.posUnlockedStoreId !== store.id) {
    return `
      <div class="pos-shell">
        <header class="pos-topbar">
          <div class="row-wrap">
            <span class="brand-mark" style="background:var(--cobalt);">${ICONS.brand}</span>
            <strong>FINDINEER &bull; Mode Kasir</strong>
          </div>
          <a href="#/owner/dashboard" class="btn btn-sm btn-outline">Kembali ke Dashboard</a>
        </header>
        <div class="container page-section">
          <form id="pos-pin-unlock-form" class="paper-panel stack-md" style="max-width:420px;margin:40px auto;text-align:center;">
            <div style="margin:auto;color:var(--cobalt);">${ICONS.lock}</div>
            <h1 class="font-display" style="font-size:1.4rem;color:var(--cobalt-deep);">Masukkan PIN Mode Kasir</h1>
            <p class="text-muted" style="font-size:0.86rem;">Toko: <strong>${escapeHtml(store.nama)}</strong> (PIN bawaan demo: <code>1234</code>)</p>
            <input name="pin" type="password" inputmode="numeric" pattern="[0-9]{4,6}" maxlength="6" class="input" style="text-align:center;font-size:1.3rem;letter-spacing:0.3em;" placeholder="••••" required autofocus />
            <button type="submit" class="btn btn-lg btn-primary btn-block">Buka Mode Kasir</button>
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
  // Mode live: create_pos_order hanya menerima tunai/QRIS. Transfer tetap
  // tersedia untuk pesanan online lewat bukti bayar.
  const posMethods = isLive() ? ['tunai', 'qris'] : ['tunai', 'qris', 'transfer'];
  const enabledPayments = posMethods.filter((m) => store.metode_bayar_aktif?.[m]);
  if (!enabledPayments.includes(posCart.metodeBayar)) {
    posCart.metodeBayar = enabledPayments[0] || 'tunai';
  }

  const paymentInfo = getStorePaymentInfo(store.id) || {};
  const tables = getStoreTablesForStore(store);
  const cashReceived = Number(posCart.uangDiterima) || 0;
  const change = Math.max(0, cashReceived - total);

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
                    <div class="paper-well row-between" style="padding:10px 14px;">
                      <div class="row-wrap" style="gap:12px;">
                        <strong class="font-display" style="font-size:1.25rem;color:var(--cobalt-deep);min-width:46px;">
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
        <div class="row-wrap" style="gap:14px;">
          <span class="brand-mark" style="background:var(--cobalt);">${ICONS.cashier}</span>
          <div>
            <strong style="font-size:1rem;">FINDINEER POS &bull; ${escapeHtml(store.nama)}</strong>
            <div style="font-size:0.74rem;color:#B8C9EC;">Mode Kasir Aktif (${store.mode_toko === 'public' ? 'Public Store' : 'Private POS'})</div>
          </div>
        </div>

        <div class="row-wrap">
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

      ${
        state.posTab === 'queue' && isPublic
          ? `<div class="container page-section">${renderOnlineQueueList()}</div>`
          : `
            <div class="pos-workspace">
              <!-- Left Menu Tiles + Inline Online Queue Preview -->
              <div class="stack-md">
                <div class="paper-panel stack-sm" style="padding:14px;">
                  <div class="row-wrap">
                    <div class="search-bar-wrap">
                      ${ICONS.search}
                      <input type="search" class="input search-bar-input" placeholder="Cari produk cepat..." value="${escapeHtml(posFilterDraft.search)}" data-action="pos-search" />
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

                <div class="pos-tile-grid">
                  ${filteredProducts
                    .map((p) => {
                      const out = p.stok <= 0;
                      const low = !out && p.stok <= (p.ambang_stok ?? 5);
                      return `
                        <button type="button" class="pos-tile" ${out ? 'disabled' : ''} data-action="pos-add" data-product-id="${escapeHtml(p.id)}">
                          <div class="pos-tile-thumb">
                            ${p.foto_url ? `<img src="${escapeHtml(p.foto_url)}" alt="${escapeHtml(p.nama)}" loading="lazy"/>` : getFoodArtForCategory('', p.nama)}
                          </div>
                          <div>
                            <div style="font-weight:800;font-size:0.88rem;line-height:1.25;">${escapeHtml(p.nama)}</div>
                            <div class="row-between" style="margin-top:4px;">
                              <strong class="text-cobalt" style="font-size:0.88rem;">${formatRupiah(p.harga)}</strong>
                              ${out ? `<span class="badge badge-err">Habis</span>` : low ? `<span class="badge badge-warn">Sisa ${p.stok}</span>` : ''}
                            </div>
                          </div>
                        </button>
                      `;
                    })
                    .join('')}
                </div>

                ${isPublic ? renderOnlineQueueList() : ''}
              </div>

              <!-- Right Cashier Ticket -->
              <aside class="paper-panel sticky-aside stack-md">
                <div class="row-between">
                  <h2 class="font-display" style="font-size:1.25rem;color:var(--cobalt-deep);">Transaksi baru</h2>
                  ${posCart.items.length > 0 ? `<button type="button" class="btn btn-sm btn-outline" data-action="pos-clear">Reset</button>` : ''}
                </div>

                <div class="row-wrap">
                  <button type="button" class="chip ${posCart.modeLayanan === 'dine_in' ? 'is-active' : ''}" data-action="pos-mode" data-mode="dine_in">Dine-in</button>
                  <button type="button" class="chip ${posCart.modeLayanan === 'take_away' ? 'is-active' : ''}" data-action="pos-mode" data-mode="take_away">Take away</button>
                </div>

                ${
                  posCart.modeLayanan === 'dine_in' && tables.length > 0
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
                          <div class="row-between" style="padding-bottom:6px;border-bottom:1px solid var(--border-line);">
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
                    : `<div class="paper-well" style="text-align:center;padding:18px;">Ketuk menu di sebelah kiri untuk menambahkan item.</div>`
                }

                <div class="row-between" style="border-top:1.5px solid var(--border-line);padding-top:10px;">
                  <strong>Total</strong>
                  <strong class="font-display" style="font-size:1.65rem;color:var(--cobalt-deep);">${formatRupiah(total)}</strong>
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
                        <div class="row-between" style="font-size:0.9rem;">
                          <span>Kembalian:</span>
                          <strong class="text-ok">${formatRupiah(change)}</strong>
                        </div>
                      </div>
                    `
                    : posCart.metodeBayar === 'qris'
                    ? `
                      <div class="paper-well row-wrap" style="align-items:center;">
                        ${paymentInfo.qris_url ? `<img src="${escapeHtml(paymentInfo.qris_url)}" alt="QRIS" style="width:88px;height:88px;background:var(--paper-card);border:var(--border-subtle);padding:4px;border-radius:8px;" />` : ''}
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
                  class="btn btn-lg btn-primary btn-block"
                  ${posCart.items.length === 0 || (posCart.metodeBayar !== 'tunai' && !posCart.confirmedDigital) ? 'disabled' : ''}
                  data-action="pos-submit"
                >
                  Bayar &amp; tampilkan struk
                </button>
                <span class="text-soft" style="font-size:0.74rem;text-align:center;">Tercatat sebagai sumber "kasir", stok berkurang otomatis &amp; masuk laporan.</span>
              </aside>
            </div>
          `
      }
    </div>
  `;
}

// ==========================================================================
// 4.16 ADMIN PLATFORM (/admin/stores)
// ==========================================================================
export const adminVenueDraft = {
  id: null,
  nama: '',
  alamat: '',
  area: '',
  maps_url: '',
  tableCount: 8,
};

export function renderAdminPage() {
  const profile = getCurrentProfile();
  if (!profile || profile.role !== 'admin') {
    return renderPublicShell(
      '/admin/stores',
      `<div class="container page-section">
        <div class="paper-panel stack-md" style="max-width:520px;margin:auto;text-align:center;padding:34px;">
          <h1 class="font-display" style="font-size:1.45rem;color:var(--cobalt-deep);">Dashboard Admin FINDINEER</h1>
          <p class="text-muted">Halaman ini khusus Admin Platform untuk verifikasi toko Public, moderasi ulasan, dan kelola foodcourt.</p>
          <div class="row-wrap" style="justify-content:center;">
            <a href="#/login?redirect=/admin/stores" class="btn btn-primary">Masuk Admin</a>
            <button type="button" class="btn btn-paper" data-action="demo-login" data-role="admin" data-redirect="/admin/stores">Masuk Admin Demo</button>
          </div>
        </div>
      </div>`
    );
  }

  const state = getState();
  const db = state.db;
  const pendingStores = db.stores.filter((s) => s.mode_toko === 'public' && s.status_verifikasi === 'pending');
  const flaggedReviews = db.reviews;
  const venues = fetchVenues();

  if (!state.adminSelectedStoreId && pendingStores.length > 0) {
    state.adminSelectedStoreId = pendingStores[0].id;
  }
  const selectedStore = db.stores.find((s) => s.id === state.adminSelectedStoreId) || pendingStores[0];

  const completenessCount = (s) => {
    let score = 0;
    if (s.nama && s.alamat) score++;
    if (s.deskripsi) score++;
    if (s.maps_url) score++;
    if (s.logo_url || s.jam_buka) score++;
    return score;
  };

  let tabContent = '';
  if (state.adminTab === 'verification') {
    tabContent = `
      <div class="admin-split">
        <div class="stack-md">
          <div class="data-table-wrap">
            <table class="data-table">
              <thead><tr><th>Toko</th><th>Pemilik</th><th>Kategori</th><th>Daftar</th><th>Kelengkapan</th></tr></thead>
              <tbody>
                ${
                  pendingStores.length > 0
                    ? pendingStores
                        .map((s) => {
                          const owner = db.profiles.find((p) => p.id === s.owner_id);
                          const comp = completenessCount(s);
                          const isSel = selectedStore?.id === s.id;
                          return `
                            <tr class="${isSel ? 'is-selected-row' : ''}" style="cursor:pointer;" data-action="admin-select-store" data-store-id="${escapeHtml(s.id)}">
                              <td><strong>${escapeHtml(s.nama)}</strong></td>
                              <td>${escapeHtml(owner?.nama || 'Pemilik')}</td>
                              <td>${escapeHtml(CATEGORY_LABELS[s.kategori] || s.kategori)}</td>
                              <td>${escapeHtml(formatDateTimeId(s.created_at).split(',')[0])}</td>
                              <td><span class="badge ${comp === 4 ? 'badge-ok' : 'badge-warn'}">${comp}/4</span></td>
                            </tr>
                          `;
                        })
                        .join('')
                    : `<tr><td colspan="5" class="text-muted">Tidak ada antrean toko Public yang menunggu verifikasi.</td></tr>`
                }
              </tbody>
            </table>
          </div>
          <p class="text-muted" style="font-size:0.84rem;">
            Hanya toko Public yang masuk antrean ini. Toko Private POS aktif otomatis tanpa verifikasi admin.
          </p>
        </div>

        ${
          selectedStore
            ? (() => {
                const owner = db.profiles.find((p) => p.id === selectedStore.owner_id);
                return `
                  <aside class="paper-panel paper-panel-accent-yellow stack-md">
                    <h2 class="font-display" style="font-size:1.2rem;color:var(--ink);">Detail Pendaftaran</h2>
                    <div class="row-wrap" style="gap:12px;">
                      <div class="cc-logo-monogram">${renderAssetLogo(selectedStore)}</div>
                      <div>
                        <strong style="font-size:1.05rem;">${escapeHtml(selectedStore.nama)}</strong>
                        <div class="text-muted" style="font-size:0.82rem;">Pemilik: ${escapeHtml(owner?.nama || '-')} (${escapeHtml(owner?.no_wa || '-')})</div>
                      </div>
                    </div>
                    <div class="paper-well stack-sm" style="font-size:0.85rem;gap:4px;">
                      <div><strong>Kategori:</strong> ${escapeHtml(CATEGORY_LABELS[selectedStore.kategori] || selectedStore.kategori)}</div>
                      <div><strong>Alamat:</strong> ${escapeHtml(selectedStore.alamat)} (Area: ${escapeHtml(selectedStore.area)})</div>
                      <div><strong>Deskripsi:</strong> ${escapeHtml(selectedStore.deskripsi)}</div>
                      <div><strong>Link Maps:</strong> ${selectedStore.maps_url ? `<a href="${escapeHtml(selectedStore.maps_url)}" target="_blank" rel="noopener noreferrer" class="text-cobalt" style="text-decoration:underline;">${escapeHtml(selectedStore.maps_url)}</a>` : '<span class="badge badge-err">Belum diisi</span>'}</div>
                    </div>
                    <form id="admin-verify-form" class="stack-sm" data-store-id="${escapeHtml(selectedStore.id)}">
                      <label class="field-label" for="adm-reject-reason">Alasan (wajib diisi jika ditolak)</label>
                      <textarea id="adm-reject-reason" name="alasan" class="textarea" placeholder="Mis. Link Google Maps belum diisi atau foto logo kurang jelas..."></textarea>
                      <div class="row-wrap">
                        <button type="button" class="btn btn-danger-outline" style="flex:1;" data-action="admin-verify" data-decision="rejected" data-store-id="${escapeHtml(selectedStore.id)}">Tolak</button>
                        <button type="button" class="btn btn-primary" style="flex:1;" data-action="admin-verify" data-decision="approved" data-store-id="${escapeHtml(selectedStore.id)}">Setujui</button>
                      </div>
                    </form>
                  </aside>
                `;
              })()
            : ''
        }
      </div>
    `;
  } else if (state.adminTab === 'reviews') {
    tabContent = `
      <div class="paper-panel stack-md">
        <div>
          <h2 style="font-size:1.1rem;">Moderasi Ulasan Pelanggan</h2>
          <p class="text-muted" style="font-size:0.86rem;">Sembunyikan ulasan kasar atau spam tanpa menghapus data dari database.</p>
        </div>
        <div class="data-table-wrap">
          <table class="data-table">
            <thead><tr><th>Toko</th><th>Pelanggan</th><th>Rating</th><th>Komentar</th><th>Status</th><th>Aksi</th></tr></thead>
            <tbody>
              ${flaggedReviews
                .map((r) => {
                  const st = db.stores.find((s) => s.id === r.store_id);
                  return `
                    <tr>
                      <td><strong>${escapeHtml(st?.nama || '-')}</strong></td>
                      <td>${escapeHtml(r.nama_pelanggan)}</td>
                      <td>${renderStars(r.rating)}</td>
                      <td style="max-width:340px;">${escapeHtml(r.komentar || '(Tanpa komentar)')}</td>
                      <td><span class="badge ${r.disembunyikan ? 'badge-err' : 'badge-ok'}">${r.disembunyikan ? 'Disembunyikan' : 'Tampil'}</span></td>
                      <td>
                        <button type="button" class="btn btn-sm ${r.disembunyikan ? 'btn-primary' : 'btn-danger-outline'}" data-action="admin-toggle-review" data-review-id="${escapeHtml(r.id)}">
                          ${r.disembunyikan ? 'Tampilkan lagi' : 'Sembunyikan'}
                        </button>
                      </td>
                    </tr>
                  `;
                })
                .join('')}
            </tbody>
          </table>
        </div>
      </div>
    `;
  } else if (state.adminTab === 'stores') {
    tabContent = `
      <div class="data-table-wrap">
        <table class="data-table">
          <thead><tr><th>Toko</th><th>Mode</th><th>Kategori</th><th>Area</th><th>Foodcourt</th><th>Status</th></tr></thead>
          <tbody>
            ${db.stores
              .map((s) => {
                const v = s.venue_id ? db.venues.find((x) => x.id === s.venue_id) : null;
                return `
                  <tr>
                    <td><strong>${escapeHtml(s.nama)}</strong><div class="text-soft mono-code" style="font-size:0.72rem;">/store/${escapeHtml(s.slug)}</div></td>
                    <td><span class="badge ${s.mode_toko === 'public' ? 'badge-cobalt' : 'badge-muted'}">${s.mode_toko === 'public' ? 'Public' : 'Private POS'}</span></td>
                    <td>${escapeHtml(CATEGORY_LABELS[s.kategori] || s.kategori)}</td>
                    <td>${escapeHtml(s.area)}</td>
                    <td>${v ? escapeHtml(v.nama) : '-'}</td>
                    <td><span class="badge ${s.status_verifikasi === 'approved' ? 'badge-ok' : s.status_verifikasi === 'pending' ? 'badge-warn' : 'badge-err'}">${escapeHtml(s.status_verifikasi)}</span></td>
                  </tr>
                `;
              })
              .join('')}
          </tbody>
        </table>
      </div>
    `;
  } else {
    // Foodcourt & Shared Tables Tab
    tabContent = `
      <div class="admin-split">
        <div class="stack-md">
          <div class="data-table-wrap">
            <table class="data-table">
              <thead><tr><th>Foodcourt</th><th>Area</th><th>Kedai</th><th>Meja Bersama</th><th>Aksi</th></tr></thead>
              <tbody>
                ${venues
                  .map(
                    (v) => `
                  <tr>
                    <td><strong>${escapeHtml(v.nama)}</strong><div class="text-soft" style="font-size:0.76rem;">${escapeHtml(v.alamat)}</div></td>
                    <td>${escapeHtml(v.area)}</td>
                    <td>${v.storeCount} kedai</td>
                    <td><span class="badge badge-ok">${v.tableCount} meja</span></td>
                    <td><button type="button" class="btn btn-sm btn-outline" data-action="admin-edit-venue" data-venue-id="${escapeHtml(v.id)}">Ubah / Meja</button></td>
                  </tr>
                `
                  )
                  .join('')}
              </tbody>
            </table>
          </div>
        </div>

        <form id="admin-venue-form" class="paper-panel stack-md">
          <div class="row-between">
            <h2 style="font-size:1.1rem;">${adminVenueDraft.id ? 'Ubah Foodcourt' : 'Tambah Foodcourt Baru'}</h2>
            ${adminVenueDraft.id ? `<button type="button" class="btn btn-sm btn-outline" data-action="admin-reset-venue">Baru</button>` : ''}
          </div>
          <div class="field">
            <label class="field-label" for="av-nama">Nama Foodcourt</label>
            <input id="av-nama" name="nama" class="input" value="${escapeHtml(adminVenueDraft.nama)}" placeholder="Foodcourt Pesisir Plaza" required />
          </div>
          <div class="field">
            <label class="field-label" for="av-alamat">Alamat lengkap</label>
            <input id="av-alamat" name="alamat" class="input" value="${escapeHtml(adminVenueDraft.alamat)}" placeholder="Jl. Pesisir No. 1, Cipatujah" required />
          </div>
          <div class="row-wrap">
            <div class="field" style="flex:1;">
              <label class="field-label" for="av-area">Area</label>
              <input id="av-area" name="area" class="input" value="${escapeHtml(adminVenueDraft.area)}" placeholder="Cipatujah" required />
            </div>
            <div class="field" style="flex:0.8;">
              <label class="field-label" for="av-tbl">Jumlah Meja Bersama</label>
              <input id="av-tbl" name="tableCount" type="number" min="1" max="40" class="input" value="${adminVenueDraft.tableCount}" required />
            </div>
          </div>
          <div class="field">
            <label class="field-label" for="av-maps">Link Google Maps (HTTPS)</label>
            <input id="av-maps" name="maps_url" type="url" class="input" value="${escapeHtml(adminVenueDraft.maps_url)}" placeholder="https://maps.app.goo.gl/..." required />
          </div>
          <button type="submit" class="btn btn-primary btn-block">Simpan Foodcourt &amp; Meja Bersama</button>
        </form>
      </div>
    `;
  }

  return `
    <div class="admin-shell">
      <header class="admin-topbar">
        <div class="row-wrap">
          <span class="brand-mark" style="background:var(--cobalt);">${ICONS.shield}</span>
          <strong>FINDINEER &bull; Admin Platform</strong>
        </div>
        <div class="row-wrap">
          <a href="#/kedai" class="btn btn-sm btn-yellow">Lihat Marketplace</a>
          <button type="button" class="btn btn-sm btn-outline" data-action="open-account-menu">${escapeHtml(profile.nama)}</button>
        </div>
      </header>

      <main class="container page-section stack-lg">
        <div class="kpi-grid-4">
          <div class="kpi-card ${pendingStores.length > 0 ? 'is-alert' : 'is-mint'}">
            <span class="text-muted" style="font-size:0.78rem;font-weight:700;">Antrean Verifikasi</span>
            <span class="kpi-value">${pendingStores.length}</span>
            <span class="text-soft" style="font-size:0.76rem;">Menunggu persetujuan</span>
          </div>
          <div class="kpi-card is-yellow">
            <span class="text-muted" style="font-size:0.78rem;font-weight:700;">Total Kedai</span>
            <span class="kpi-value">${db.stores.length}</span>
            <span class="text-soft" style="font-size:0.76rem;">Public &amp; Private POS</span>
          </div>
          <div class="kpi-card is-sky">
            <span class="text-muted" style="font-size:0.78rem;font-weight:700;">Ulasan Masuk</span>
            <span class="kpi-value">${flaggedReviews.length}</span>
            <span class="text-soft" style="font-size:0.76rem;">Dapat dimoderasi</span>
          </div>
          <div class="kpi-card is-mint">
            <span class="text-muted" style="font-size:0.78rem;font-weight:700;">Foodcourt</span>
            <span class="kpi-value">${venues.length}</span>
            <span class="text-soft" style="font-size:0.76rem;">Lokasi meja bersama</span>
          </div>
        </div>

        <div class="tab-strip">
          <button type="button" class="tab-pill ${state.adminTab === 'verification' ? 'is-active' : ''}" data-action="admin-tab" data-tab="verification">Verifikasi toko (${pendingStores.length})</button>
          <button type="button" class="tab-pill ${state.adminTab === 'reviews' ? 'is-active' : ''}" data-action="admin-tab" data-tab="reviews">Moderasi ulasan (${flaggedReviews.length})</button>
          <button type="button" class="tab-pill ${state.adminTab === 'stores' ? 'is-active' : ''}" data-action="admin-tab" data-tab="stores">Semua toko (${db.stores.length})</button>
          <button type="button" class="tab-pill ${state.adminTab === 'venues' ? 'is-active' : ''}" data-action="admin-tab" data-tab="venues">Foodcourt (${venues.length})</button>
        </div>

        ${tabContent}
      </main>
      ${renderAdminMobileDock(state.adminTab, pendingStores.length)}
    </div>
  `;
}
