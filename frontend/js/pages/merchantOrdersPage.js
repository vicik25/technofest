/**
 * pages/merchantOrdersPage.js — Merchant Incoming Orders Kanban (/owner/orders)
 */

import { getState } from '../state.js';
import { getOrderStatusCartoonArt } from '../foodArt.js';
import { fetchStoreOrders } from '../services/apiAdapter.js';
import { renderMerchantShell } from '../components/shell.js';
import { ICONS } from '../icons.js';
import {
  ORDER_STATUS_LABELS,
  PAYMENT_METHOD_LABELS,
  PAYMENT_STATUS_LABELS,
  SERVICE_MODE_LABELS,
  buildWhatsAppLink,
  escapeHtml,
  formatRupiah,
  formatTimeOnly,
} from '../utils.js';
import { requireOwnerStore } from './merchantGuard.js';
import { renderOwnerSetupPage } from './merchantSetupPage.js';

export function renderOwnerOrders() {
  const { store, errorHtml } = requireOwnerStore();
  if (errorHtml) return errorHtml;
  if (!store) return renderOwnerSetupPage();

  const state = getState();
  const f = state.ownerFilter;
  const allOrders = fetchStoreOrders(store.id).filter((o) => {
    const matchSource = f.orderSource === 'all' || o.sumber === f.orderSource;
    const matchMode = f.orderMode === 'all' || o.mode_layanan === f.orderMode;
    return matchSource && matchMode;
  });

  const cols = [
    { key: 'placed', label: 'Baru', cls: 'col-placed' },
    { key: 'confirmed', label: 'Dikonfirmasi', cls: 'col-confirmed' },
    { key: 'preparing', label: 'Diproses', cls: 'col-preparing' },
    { key: 'ready', label: 'Siap diambil', cls: 'col-ready' },
  ];

  const finishedList = allOrders.filter((o) => ['completed', 'rejected', 'cancelled'].includes(o.status_pesanan)).slice(0, 8);
  const newCount = allOrders.filter((o) => o.status_pesanan === 'placed').length;

  const renderKanbanCard = (ord) => {
    const payStatus = ord.status_bayar;
    const payMethod = ord.payment?.metode || 'tunai';
    const isDigital = ['qris', 'transfer'].includes(payMethod);
    const mustPayBeforeProcess = isDigital && payStatus !== 'paid';

    const serviceInfo =
      ord.mode_layanan === 'dine_in'
        ? ord.table_nomor
          ? `Dine-in · Meja ${ord.table_nomor}`
          : `Dine-in · a.n. ${ord.nama_pelanggan}`
        : `${SERVICE_MODE_LABELS[ord.mode_layanan] || ord.mode_layanan}${ord.waktu_ambil ? ` · ${formatTimeOnly(ord.waktu_ambil)}` : ''}`;

    const waUrl = ord.no_wa_pelanggan
      ? buildWhatsAppLink(ord.no_wa_pelanggan, `Halo ${ord.nama_pelanggan}, terkait pesanan #${ord.kode} di ${store.nama}: `)
      : null;

    let statusActions = '';
    if (ord.status_pesanan === 'placed') {
      statusActions = `
        <div class="row-wrap" style="gap:6px;">
          <button type="button" class="btn btn-sm btn-danger-outline" style="flex:1;" data-action="owner-reject-order" data-order-id="${escapeHtml(ord.id)}">Tolak</button>
          <button type="button" class="btn btn-sm btn-primary" style="flex:1;" data-action="owner-advance-order" data-order-id="${escapeHtml(ord.id)}" data-next="confirmed">Terima</button>
        </div>
      `;
    } else if (ord.status_pesanan === 'confirmed') {
      statusActions = `
        <button type="button" class="btn btn-sm btn-primary btn-block" ${mustPayBeforeProcess ? 'disabled' : ''} data-action="owner-advance-order" data-order-id="${escapeHtml(ord.id)}" data-next="preparing">
          ${mustPayBeforeProcess ? 'Mulai proses (bayar dulu)' : 'Mulai proses'}
        </button>
      `;
    } else if (ord.status_pesanan === 'preparing') {
      statusActions = `
        <button type="button" class="btn btn-sm btn-primary btn-block" data-action="owner-advance-order" data-order-id="${escapeHtml(ord.id)}" data-next="ready">Siap diambil</button>
      `;
    } else if (ord.status_pesanan === 'ready') {
      statusActions = `
        <button type="button" class="btn btn-sm btn-primary btn-block" ${payStatus !== 'paid' ? 'disabled' : ''} data-action="owner-advance-order" data-order-id="${escapeHtml(ord.id)}" data-next="completed">
          ${payStatus !== 'paid' ? 'Selesai (lunasi dulu)' : 'Selesai'}
        </button>
      `;
    }

    return `
      <article class="kanban-order-card reveal-card">
        <div class="row-between">
          <div class="row-wrap" style="gap:8px;">
            <span style="display:inline-flex;width:28px;height:24px;align-items:center;justify-content:center;">${getOrderStatusCartoonArt(ord.status_pesanan)}</span>
            <strong class="mono-code" style="font-size:1rem;color:var(--tomato-deep);">#${escapeHtml(ord.kode)}</strong>
          </div>
          <span class="badge badge-muted">${ord.sumber === 'pos' ? 'Kasir' : 'Online'}</span>
        </div>
        <div class="row-between" style="font-size:0.78rem;">
          <span class="text-muted">${escapeHtml(serviceInfo)}</span>
          ${ord.nomor_antrean ? `<strong class="text-cobalt">A-${String(ord.nomor_antrean).padStart(2, '0')}</strong>` : ''}
        </div>
        <div style="font-size:0.84rem;">
          ${ord.items.map((it) => `<div>${it.qty}&times; ${escapeHtml(it.nama_snapshot)}</div>`).join('')}
          ${ord.catatan ? `<div class="text-warn" style="font-size:0.76rem;margin-top:3px;">Catatan: "${escapeHtml(ord.catatan)}"</div>` : ''}
          <div style="margin-top:4px;"><strong>${formatRupiah(ord.total)}</strong></div>
        </div>

        <div>
          <span class="badge ${payStatus === 'paid' ? 'badge-ok' : payStatus === 'failed' ? 'badge-err' : 'badge-warn'}">
            ${escapeHtml(PAYMENT_METHOD_LABELS[payMethod] || payMethod)} &bull; ${escapeHtml(PAYMENT_STATUS_LABELS[payStatus] || payStatus)}
          </span>
        </div>

        ${
          isDigital && payStatus !== 'paid' && ord.payment?.bukti_url
            ? `
              <div class="row-wrap" style="gap:6px;">
                <button type="button" class="btn btn-sm btn-outline" style="flex:1;" data-action="owner-view-proof" data-order-id="${escapeHtml(ord.id)}">Lihat bukti</button>
                <button type="button" class="btn btn-sm btn-ok" style="flex:1;" data-action="owner-confirm-payment" data-order-id="${escapeHtml(ord.id)}">Konfirmasi lunas</button>
              </div>
            `
            : !isDigital && payStatus !== 'paid'
            ? `<button type="button" class="btn btn-sm btn-ok btn-block" data-action="owner-confirm-payment" data-order-id="${escapeHtml(ord.id)}">Tandai lunas (Tunai)</button>`
            : ''
        }

        <div class="row-wrap" style="gap:6px;">
          ${waUrl ? `<a href="${escapeHtml(waUrl)}" target="_blank" rel="noopener noreferrer" class="btn btn-sm btn-outline" style="flex:1;">${ICONS.whatsapp} WhatsApp</a>` : ''}
          <button type="button" class="btn btn-sm btn-outline" style="flex:1;" data-action="owner-quick-msg" data-order-id="${escapeHtml(ord.id)}">Pesan cepat</button>
        </div>

        ${statusActions}
      </article>
    `;
  };

  const activeMobileCol = f.mobileKanbanCol || 'placed';
  const body = `
    <div class="paper-panel row-between">
      <div class="row-wrap" style="gap:12px;">
        <div class="chip-row">
          <span class="text-muted" style="font-size:0.8rem;font-weight:700;">Sumber:</span>
          <button type="button" class="chip ${f.orderSource === 'all' ? 'is-active' : ''}" data-action="owner-ord-source" data-val="all">Semua</button>
          <button type="button" class="chip ${f.orderSource === 'online' ? 'is-active' : ''}" data-action="owner-ord-source" data-val="online">Online</button>
          <button type="button" class="chip ${f.orderSource === 'pos' ? 'is-active' : ''}" data-action="owner-ord-source" data-val="pos">Kasir</button>
        </div>
        <div class="chip-row">
          <span class="text-muted" style="font-size:0.8rem;font-weight:700;">Mode:</span>
          <button type="button" class="chip ${f.orderMode === 'all' ? 'is-active' : ''}" data-action="owner-ord-mode" data-val="all">Semua</button>
          <button type="button" class="chip ${f.orderMode === 'dine_in' ? 'is-active' : ''}" data-action="owner-ord-mode" data-val="dine_in">Dine-in</button>
          <button type="button" class="chip ${f.orderMode === 'take_away' ? 'is-active' : ''}" data-action="owner-ord-mode" data-val="take_away">Take away</button>
          <button type="button" class="chip ${f.orderMode === 'pre_order' ? 'is-active' : ''}" data-action="owner-ord-mode" data-val="pre_order">Pre-order</button>
        </div>
      </div>

      <div class="row-wrap">
        <span class="badge badge-warn">${newCount} pesanan baru</span>
        <button type="button" class="btn btn-sm btn-yellow" data-action="owner-quick-msg" data-order-id="">Kirim ke semua aktif</button>
        <button type="button" class="btn btn-sm btn-outline" data-action="toggle-sound">${state.soundEnabled ? 'Bunyi: Aktif' : 'Bunyi: Mati'}</button>
      </div>
    </div>

    <div class="kanban-mobile-tabs" role="tablist" aria-label="Kolom status pesanan">
      ${cols
        .map((c) => {
          const count = allOrders.filter((o) => o.status_pesanan === c.key).length;
          return `
            <button type="button" class="kanban-mobile-tab ${c.key === activeMobileCol ? 'is-active' : ''}" data-action="owner-mobile-kanban-col" data-col="${c.key}">
              <span>${c.label === 'Siap diambil' ? 'Siap' : c.label === 'Dikonfirmasi' ? 'Konfirm' : c.label}</span>
              <strong class="mono-code">${count}</strong>
            </button>
          `;
        })
        .join('')}
    </div>

    <div class="kanban-board">
      ${cols
        .map((c) => {
          const colOrders = allOrders.filter((o) => o.status_pesanan === c.key);
          return `
            <section class="kanban-col ${c.key === activeMobileCol ? 'is-mobile-active' : ''}">
              <div class="kanban-col-head ${c.cls}">
                <span>${c.label} (${colOrders.length})</span>
              </div>
              <div class="kanban-col-body">
                ${colOrders.length > 0 ? colOrders.map(renderKanbanCard).join('') : `<p class="text-soft" style="font-size:0.8rem;text-align:center;padding:18px 8px;">Kosong</p>`}
              </div>
            </section>
          `;
        })
        .join('')}
    </div>

    <section class="paper-panel stack-sm">
      <h2 style="font-size:1rem;">Riwayat terbaru selesai / ditolak</h2>
      <div class="data-table-wrap">
        <table class="data-table">
          <thead><tr><th>Kode</th><th>Sumber</th><th>Layanan</th><th>Total</th><th>Status</th><th>Bayar</th></tr></thead>
          <tbody>
            ${
              finishedList.length > 0
                ? finishedList
                    .map(
                      (o) => `
                    <tr>
                      <td><strong class="mono-code">#${escapeHtml(o.kode)}</strong></td>
                      <td>${o.sumber === 'pos' ? 'Kasir' : 'Online'}</td>
                      <td>${escapeHtml(SERVICE_MODE_LABELS[o.mode_layanan] || o.mode_layanan)}</td>
                      <td><strong>${formatRupiah(o.total)}</strong></td>
                      <td><span class="badge ${o.status_pesanan === 'completed' ? 'badge-ok' : 'badge-err'}">${escapeHtml(ORDER_STATUS_LABELS[o.status_pesanan])}</span></td>
                      <td><span class="badge ${o.status_bayar === 'paid' ? 'badge-ok' : 'badge-muted'}">${escapeHtml(PAYMENT_STATUS_LABELS[o.status_bayar])}</span></td>
                    </tr>
                  `
                    )
                    .join('')
                : `<tr><td colspan="6" class="text-muted">Belum ada riwayat pesanan selesai atau ditolak.</td></tr>`
            }
          </tbody>
        </table>
      </div>
    </section>
  `;

  return renderMerchantShell('/owner/orders', 'Pesanan masuk', body);
}
