/**
 * pages/merchantDashboardPage.js — Merchant Business Overview (/owner/dashboard)
 */

import { ICONS } from '../icons.js';
import { CARTOON_SCENES, KPI_MINI_ART, MERCHANT_MINI_ART } from '../foodArt.js';
import {
  fetchOwnerProducts,
  fetchStoreOrders,
  getProduct30DayAvgVolume,
  getStoreReport,
} from '../services/apiAdapter.js';
import { renderDailyBepProgress, renderOnlineVsPosChart } from '../components/charts.js';
import { renderMerchantShell } from '../components/shell.js';
import { ORDER_STATUS_LABELS, SERVICE_MODE_LABELS, escapeHtml, formatRupiah } from '../utils.js';
import { requireOwnerStore } from './merchantGuard.js';
import { renderOwnerSetupPage } from './merchantSetupPage.js';
import { reportFilterDraft } from './merchantReportsPage.js';

export function renderOwnerDashboard() {
  const { store, errorHtml } = requireOwnerStore();
  if (errorHtml) return errorHtml;
  if (!store) return renderOwnerSetupPage();

  const period = reportFilterDraft.period === 'custom' ? '7d' : reportFilterDraft.period;
  const rep = getStoreReport(store.id, { period });
  const todayReport = getStoreReport(store.id, { period: 'today' });
  const orders = fetchStoreOrders(store.id);
  const products = fetchOwnerProducts(store.id);

  const newOrders = orders.filter((o) => o.status_pesanan === 'placed');
  const waitingPayment = orders.filter((o) => o.status_bayar === 'waiting_confirmation');
  const recent5 = [...orders].sort((a, b) => new Date(b.created_at) - new Date(a.created_at)).slice(0, 5);
  const lowStock = products.filter((p) => p.aktif && p.stok <= (p.ambang_stok ?? 5));
  const missingHppCount = products.filter((p) => p.hpp === null || p.hpp === undefined || p.hpp === '').length;
  const marginPct = rep.omzet > 0 ? ((rep.labaKotor / rep.omzet) * 100).toFixed(1).replace('.', ',') : '0';
  const seriesOnlineTotal = (rep.dailySeries || []).reduce((sum, d) => sum + (Number(d.online) || 0), 0);
  const seriesPosTotal = (rep.dailySeries || []).reduce((sum, d) => sum + (Number(d.pos) || 0), 0);

  // Business Simulation Preview using first active product + actual monthly expenses
  const activeProds = products.filter((p) => p.aktif);
  const flagship = activeProds[0] || null;
  let simPreviewHtml = '';
  if (flagship) {
    const hasHpp = flagship.hpp !== null && flagship.hpp !== undefined && flagship.hpp !== '';
    const unitHpp = hasHpp ? Number(flagship.hpp) : null;
    const unitMargin = hasHpp ? Number(flagship.harga) - unitHpp : null;
    const volumeInfo = getProduct30DayAvgVolume(store.id, flagship.id);
    const avgVol = Number(volumeInfo.value);
    const hasObservedVolume =
      ['rpc', 'orders-cache', 'demo-orders'].includes(volumeInfo.source) &&
      Number.isFinite(avgVol) &&
      avgVol > 0;
    const estMonthlyGross = hasObservedVolume && unitMargin !== null ? unitMargin * avgVol * 30 : null;
    const estMonthlyNet = estMonthlyGross === null ? null : estMonthlyGross - (rep.totalMonthlyExpenses || 0);
    simPreviewHtml = `
      <div class="paper-panel paper-panel-accent-red stack-md">
        <div class="row-between">
          <div class="row-wrap" style="gap:12px;">
            <div class="cartoon-mini-svg">${MERCHANT_MINI_ART.simulation}</div>
            <div class="stack-sm" style="gap:4px;">
              <span class="manga-chapter-kicker" style="margin-bottom:0;"><span class="manga-chapter-num">SIMULASI BISNIS</span> PREVIEW EKONOMI MENU</span>
              <h2 class="font-display" style="font-size:1.12rem;">Simulasi Margin, Break-Even &amp; Skenario Bisnis</h2>
            </div>
          </div>
          <a href="#/owner/simulation" class="btn btn-primary btn-sm">${ICONS.sliders} Buka Simulasi &rarr;</a>
        </div>
        <div class="dash-sim-strip">
          <div class="dash-sim-cell">
            <span class="text-soft" style="font-size:0.73rem;">Menu Acuan</span>
            <strong style="font-size:0.9rem;">${escapeHtml(flagship.nama)}</strong>
          </div>
          <div class="dash-sim-cell">
            <span class="text-soft" style="font-size:0.73rem;">Margin / Porsi</span>
            <strong class="${unitMargin === null ? 'text-muted' : unitMargin >= 0 ? 'text-ok' : 'text-err'}" style="font-size:0.92rem;">${unitMargin === null ? 'HPP belum diisi' : formatRupiah(unitMargin)}</strong>
          </div>
          <div class="dash-sim-cell">
            <span class="text-soft" style="font-size:0.73rem;">Volume rata-rata 30 Hari</span>
            <strong style="font-size:0.92rem;">${hasObservedVolume ? `${avgVol.toLocaleString('id-ID', { maximumFractionDigits: 2 })} porsi / hari` : 'Belum ada data'}</strong>
          </div>
          <div class="dash-sim-cell">
            <span class="text-soft" style="font-size:0.73rem;">Est. Laba Bersih / Bln</span>
            <strong class="${estMonthlyNet === null ? 'text-muted' : estMonthlyNet >= 0 ? 'text-ok' : 'text-err'}" style="font-size:0.92rem;">${estMonthlyNet === null ? 'Data belum cukup' : formatRupiah(estMonthlyNet)}</strong>
          </div>
        </div>
        <p class="text-soft" style="font-size:0.79rem;">
          Estimasi laba hanya ditampilkan jika HPP dan volume 30 hari tersedia; biaya operasional tercatat dapat belum lengkap.
        </p>
      </div>
    `;
  }

  const body = `
    <section class="merchant-welcome-hero reveal-card">
      <div class="merchant-welcome-grid">
        <div class="stack-sm">
          <div class="row-wrap" style="gap:8px;">
            <span class="badge badge-warn">PUSAT KENDALI TOKO</span>
            <span class="mono-code" style="font-size:0.74rem;color:var(--on-hero-sub);">${store.mode_toko === 'public' ? 'Public Store' : 'Private POS'} &bull; ${escapeHtml(store.area)}</span>
          </div>
          <h2 class="font-display" style="font-size:clamp(1.38rem,2.5vw,1.9rem);color:var(--on-hero-text);line-height:1.15;">
            Dapur ${escapeHtml(store.nama)}
          </h2>
          <p style="font-size:0.88rem;color:var(--on-hero-sub);max-width:46ch;">
            ${newOrders.length} pesanan baru &bull; ${lowStock.length} stok tipis.
          </p>
          <div class="row-wrap" style="padding-top:4px;gap:8px;">
            <button type="button" class="btn btn-yellow" data-action="open-pos-pin-modal">
              ${ICONS.cashier} <span>Buka Mode Kasir (POS)</span>
            </button>
            <a href="#/owner/products" class="btn btn-hero-ghost">${ICONS.box} Kelola Menu (${products.length})</a>
          </div>
        </div>

        <div class="page-hero-art-box">
          ${CARTOON_SCENES.merchantCounter}
        </div>
      </div>
    </section>

    <div class="stack-sm" style="gap:10px;">
      <div class="row-between" style="padding-inline:2px;">
        <div class="chip-row">
          <button type="button" class="chip ${period === 'today' ? 'is-active' : ''}" data-action="dash-period" data-period="today">Hari ini</button>
          <button type="button" class="chip ${period === '7d' ? 'is-active' : ''}" data-action="dash-period" data-period="7d">7 hari</button>
          <button type="button" class="chip ${period === '30d' ? 'is-active' : ''}" data-action="dash-period" data-period="30d">30 hari</button>
        </div>
        <span class="text-soft" style="font-size:0.78rem;">Transaksi Selesai &amp; Lunas (Online + Kasir)</span>
      </div>

      <div class="kpi-cluster reveal-pop" style="--stagger:0;">
        <div class="kpi-cluster-cell is-yellow">
          <div class="kpi-head-row">
            <span class="text-muted" style="font-size:0.78rem;font-weight:700;">Omzet</span>
            ${KPI_MINI_ART.omzet}
          </div>
          <span class="kpi-value">${formatRupiah(rep.omzet)}</span>
          <span class="text-ok" style="font-size:0.76rem;font-weight:700;">Online + Kasir</span>
        </div>
        <div class="kpi-cluster-cell is-sky">
          <div class="kpi-head-row">
            <span class="text-muted" style="font-size:0.78rem;font-weight:700;">Transaksi</span>
            ${KPI_MINI_ART.trx}
          </div>
          <span class="kpi-value">${rep.transaksi}</span>
          <span class="text-soft" style="font-size:0.76rem;">Selesai &amp; Lunas</span>
        </div>
        <div class="kpi-cluster-cell is-mint">
          <div class="kpi-head-row">
            <span class="text-muted" style="font-size:0.78rem;font-weight:700;">Laba kotor</span>
            ${KPI_MINI_ART.profit}
          </div>
          <span class="kpi-value">${formatRupiah(rep.labaKotor)}</span>
          <span class="text-cobalt" style="font-size:0.76rem;font-weight:700;">Margin ${marginPct}%</span>
        </div>
        <div class="kpi-cluster-cell is-alert">
          <div class="kpi-head-row">
            <span class="text-muted" style="font-size:0.78rem;font-weight:700;">Pesanan baru</span>
            ${KPI_MINI_ART.orders}
          </div>
          <span class="kpi-value" style="color:var(--err-ink);">${newOrders.length}</span>
          <span class="text-err" style="font-size:0.76rem;font-weight:700;">${waitingPayment.length} menunggu bayar</span>
        </div>
      </div>
    </div>

    ${simPreviewHtml}
    ${renderDailyBepProgress(todayReport.labaKotor, todayReport.totalMonthlyExpenses)}

    <div class="merchant-2col">
      <section class="paper-panel report-card-accent stack-md">
        <div class="row-between">
          <div class="row-wrap" style="gap:10px;">
            <div class="cartoon-mini-svg" style="width:44px;height:38px;">${MERCHANT_MINI_ART.reports}</div>
            <div>
              <h2 style="font-size:1.05rem;">Penjualan (Online vs Kasir)</h2>
            </div>
          </div>
          <div class="row-wrap" style="font-size:0.76rem;font-weight:700;">
            <span style="color:var(--tomato);">&#9632; Online</span>
            <span style="color:var(--butter-burnt);">&#9632; Kasir</span>
          </div>
        </div>

        <div class="merchant-chart-compare">
          <div class="chart-compare-pill">
            <span style="font-size:0.78rem;font-weight:700;color:var(--tomato-deep);">&#9679; Online</span>
            <strong class="mono-code" style="font-size:0.86rem;">${formatRupiah(seriesOnlineTotal)}</strong>
          </div>
          <div class="chart-compare-pill">
            <span style="font-size:0.78rem;font-weight:700;color:var(--ink);"><span style="display:inline-block;width:9px;height:9px;border-radius:50%;background:var(--butter);border:1.5px solid var(--ink);margin-right:4px;"></span>Kasir POS</span>
            <strong class="mono-code" style="font-size:0.86rem;">${formatRupiah(seriesPosTotal)}</strong>
          </div>
        </div>

        ${renderOnlineVsPosChart(rep.dailySeries, { stacked: false })}
      </section>

      <section class="paper-panel stack-sm">
        <div class="row-between">
          <h2 style="font-size:1.05rem;">Pesanan terbaru</h2>
          <a href="#/owner/orders" class="text-cobalt" style="font-size:0.82rem;font-weight:700;">Buka papan &rarr;</a>
        </div>
        <div class="dash-inline-list">
          ${
            recent5.length > 0
              ? recent5
                  .map(
                    (o) => `
                  <a href="#/owner/orders" class="dash-inline-row">
                    <div style="min-width:0;">
                      <strong class="mono-code">${escapeHtml(o.kode)}</strong>
                      <div class="text-soft" style="font-size:0.76rem;">
                        ${SERVICE_MODE_LABELS[o.mode_layanan] || o.mode_layanan}${o.table_nomor ? ` · Meja ${o.table_nomor}` : ''} ${o.nomor_antrean ? `· A-${String(o.nomor_antrean).padStart(2, '0')}` : ''}
                      </div>
                    </div>
                    <span class="badge ${o.status_pesanan === 'completed' ? 'badge-ok' : o.status_pesanan === 'placed' ? 'badge-warn' : 'badge-cobalt'}">
                      ${escapeHtml(ORDER_STATUS_LABELS[o.status_pesanan])}
                    </span>
                  </a>
                `
                  )
                  .join('')
              : `<p class="text-muted" style="font-size:0.86rem;">Belum ada pesanan masuk.</p>`
          }
        </div>
      </section>
    </div>

    <div class="merchant-2col">
      <section class="paper-panel stack-sm">
        <h2 style="font-size:1.05rem;">Produk terlaris</h2>
        ${
          rep.topProducts.length > 0
            ? `<div class="stack-sm">
                ${rep.topProducts
                  .slice(0, 5)
                  .map((p) => {
                    const maxQ = rep.topProducts[0].qty || 1;
                    const pct = Math.max(8, Math.round((p.qty / maxQ) * 100));
                    return `
                      <div class="row-between" style="gap:10px;">
                        <span style="min-width:150px;font-size:0.86rem;font-weight:600;">${escapeHtml(p.nama)}</span>
                        <div style="flex:1;height:12px;background:var(--sand);border-radius:99px;overflow:hidden;border:1px solid var(--sand-line);">
                          <div style="width:${pct}%;height:100%;background:var(--tomato);border-radius:99px;"></div>
                        </div>
                        <strong style="min-width:34px;text-align:right;font-size:0.86rem;">${p.qty}</strong>
                      </div>
                    `;
                  })
                  .join('')}
              </div>`
            : `<p class="text-muted" style="font-size:0.86rem;">Belum ada data produk terjual pada periode ini.</p>`
        }
      </section>

      <section class="paper-panel stack-sm">
        <div class="row-between">
          <h2 style="font-size:1.05rem;">Stok menipis</h2>
          <a href="#/owner/products" class="text-cobalt" style="font-size:0.82rem;font-weight:700;">Kelola stok &rarr;</a>
        </div>
        ${
          lowStock.length > 0
            ? `<div class="dash-inline-list">
                ${lowStock
                  .map(
                    (p) => `
                  <div class="dash-inline-row">
                    <span style="font-weight:700;font-size:0.88rem;">${escapeHtml(p.nama)}</span>
                    <span class="badge ${p.stok === 0 ? 'badge-err' : 'badge-warn'}">${p.stok === 0 ? 'Habis' : `Sisa ${p.stok}`}</span>
                  </div>
                `
                  )
                  .join('')}
              </div>`
            : `<p class="text-ok" style="font-size:0.86rem;">Semua stok menu masih aman.</p>`
        }
        ${missingHppCount > 0 ? `<div class="text-err" style="font-size:0.8rem;font-weight:700;">HPP belum diisi: ${missingHppCount} produk</div>` : ''}
      </section>
    </div>
  `;

  return renderMerchantShell('/owner/dashboard', 'Ringkasan toko', body);
}
