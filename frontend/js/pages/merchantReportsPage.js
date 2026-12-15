/**
 * pages/merchantReportsPage.js — Sales, HPP Profit & Operational Expenses (/owner/reports)
 */

import { getState } from '../state.js';
import { MERCHANT_MINI_ART } from '../foodArt.js';
import { getSimulationTracking, getStoreReport } from '../services/apiAdapter.js';
import { renderHourlyChart, renderOnlineVsPosChart } from '../components/charts.js';
import { renderMerchantShell } from '../components/shell.js';
import { escapeHtml, formatDateTimeId, formatRupiah, todayDateStr } from '../utils.js';
import { requireOwnerStore } from './merchantGuard.js';
import { renderOwnerSetupPage } from './merchantSetupPage.js';

export const reportFilterDraft = {
  period: '7d',
  source: 'all',
  customStart: todayDateStr(),
  customEnd: todayDateStr(),
};

function csvCell(value) {
  let text = value === null || value === undefined ? '' : String(value);
  if (typeof value === 'string' && /^[=+\-@]/.test(text)) text = `'${text}`;
  return `"${text.replace(/"/g, '""')}"`;
}

export function buildReportCsv(report, filters, tracking) {
  const endDate = filters.period === 'custom' ? filters.customEnd : todayDateStr();
  let startDate = endDate;
  const periodDays = filters.period === 'today' ? 1 : filters.period === '30d' ? 30 : filters.period === 'custom' ? 0 : 7;
  if (periodDays > 1) {
    const start = new Date(`${endDate}T00:00:00`);
    start.setDate(start.getDate() - periodDays + 1);
    startDate = `${start.getFullYear()}-${String(start.getMonth() + 1).padStart(2, '0')}-${String(start.getDate()).padStart(2, '0')}`;
  } else if (filters.period === 'custom') {
    startDate = filters.customStart;
  }
  const reportExpenses = (report.expenses || []).filter(
    (expense) => String(expense.tanggal || '') >= startDate && String(expense.tanggal || '') <= endDate
  );
  const rows = [
    ['Laporan FINDINEER'],
    ['Periode', filters.period, 'Sumber', filters.source],
    ['Tanggal mulai kustom', filters.customStart || '', 'Tanggal akhir kustom', filters.customEnd || ''],
    ['Omzet', report.omzet, 'HPP', report.hpp, 'Laba kotor', report.labaKotor],
    ['Biaya operasional', report.biayaOps, 'Estimasi laba bersih', report.estLabaBersih],
    [],
    ['Rincian harian'],
    ['Tanggal', 'Omzet online', 'Omzet kasir'],
    ...(report.dailySeriesAll || report.dailySeries || []).map((day) => [day.date, day.online, day.pos]),
    [],
    ['Produk terlaris'],
    ['Nama produk', 'Terjual', 'Omzet', 'Margin (%)'],
    ...(report.topProducts || []).map((product) => [product.nama, product.qty, product.omzet, product.marginPct]),
    [],
    ['Biaya operasional'],
    ['Nama biaya', 'Tanggal', 'Nominal'],
    ...reportExpenses.map((expense) => [expense.nama, expense.tanggal, expense.nominal]),
    [],
    ['Riwayat perubahan harga dari simulasi'],
    ['Waktu', 'Menu', 'Harga lama', 'Harga baru', 'HPP lama', 'HPP baru', 'Estimasi laba kotor/hari sebelum', 'Estimasi laba kotor/hari sesudah', 'Perubahan laba kotor/hari', 'Skenario'],
    ...((tracking?.priceHistory || []).map((item) => [
      item.created_at,
      item.product_name,
      item.old_price,
      item.new_price,
      item.old_hpp,
      item.new_hpp,
      item.estimated_daily_gross_before,
      item.estimated_daily_gross_after,
      item.estimated_daily_gross_delta,
      item.scenario_name,
    ])),
    [],
    ['Peringatan penyimpangan'],
    ['Waktu', 'Skenario', 'Target laba kotor harian', 'Aktual rata-rata harian', 'Penyimpangan (%)'],
    ...((tracking?.alerts || []).map((item) => [
      item.created_at,
      item.scenario_name,
      item.expected_daily_gross,
      item.actual_daily_gross,
      item.deviation_pct,
    ])),
  ];
  return `\uFEFF${rows.map((row) => row.map(csvCell).join(';')).join('\r\n')}`;
}

export function renderOwnerReports() {
  const { store, errorHtml } = requireOwnerStore();
  if (errorHtml) return errorHtml;
  if (!store) return renderOwnerSetupPage();

  const state = getState();
  const rep = getStoreReport(store.id, reportFilterDraft);
  const tracking = getSimulationTracking(store.id);
  const isAddingExpense = Boolean(state.submittingKeys['owner-expense-form']);

  const body = `
    <div class="merchant-page-opener reveal-card">
      <div class="row-wrap" style="gap:14px;">
        <div class="cartoon-mini-svg">${MERCHANT_MINI_ART.reports}</div>
        <div>
          <strong style="font-size:1.04rem;color:var(--ink);">Rekap Penjualan, HPP &amp; Biaya Operasional</strong>
          <div class="text-muted" style="font-size:0.84rem;">Gabungan transaksi online &amp; kasir POS yang telah selesai dan lunas.</div>
        </div>
      </div>
      <span class="badge ${rep.estLabaBersih >= 0 ? 'badge-ok' : 'badge-err'}">Est. Laba Bersih: ${formatRupiah(rep.estLabaBersih)}</span>
      <button type="button" class="btn btn-sm btn-primary" data-action="export-owner-report">Unduh Excel (CSV)</button>
    </div>

    <div class="paper-panel row-between">
      <div class="chip-row">
        <button type="button" class="chip ${reportFilterDraft.period === 'today' ? 'is-active' : ''}" data-action="rep-period" data-val="today">Hari ini</button>
        <button type="button" class="chip ${reportFilterDraft.period === '7d' ? 'is-active' : ''}" data-action="rep-period" data-val="7d">7 hari</button>
        <button type="button" class="chip ${reportFilterDraft.period === '30d' ? 'is-active' : ''}" data-action="rep-period" data-val="30d">30 hari</button>
        <button type="button" class="chip ${reportFilterDraft.period === 'custom' ? 'is-active' : ''}" data-action="rep-period" data-val="custom">Kustom</button>
        ${
          reportFilterDraft.period === 'custom'
            ? `<input type="date" class="input" style="width:auto;" value="${escapeHtml(reportFilterDraft.customStart)}" data-action="rep-date-start" />
               <input type="date" class="input" style="width:auto;" value="${escapeHtml(reportFilterDraft.customEnd)}" data-action="rep-date-end" />`
            : ''
        }
      </div>

      <div class="chip-row">
        <span class="text-muted" style="font-size:0.8rem;font-weight:700;">Sumber:</span>
        <button type="button" class="chip ${reportFilterDraft.source === 'all' ? 'is-active' : ''}" data-action="rep-source" data-val="all">Semua</button>
        <button type="button" class="chip ${reportFilterDraft.source === 'online' ? 'is-active' : ''}" data-action="rep-source" data-val="online">Online</button>
        <button type="button" class="chip ${reportFilterDraft.source === 'pos' ? 'is-active' : ''}" data-action="rep-source" data-val="pos">Kasir</button>
      </div>
    </div>

    <div class="kpi-grid-5">
      <div class="kpi-card is-yellow"><span class="text-muted" style="font-size:0.78rem;">Omzet</span><span class="kpi-value" style="font-size:1.25rem;">${formatRupiah(rep.omzet)}</span></div>
      <div class="kpi-card"><span class="text-muted" style="font-size:0.78rem;">HPP</span><span class="kpi-value" style="font-size:1.25rem;color:var(--ink-muted);">${formatRupiah(rep.hpp)}</span></div>
      <div class="kpi-card is-mint"><span class="text-muted" style="font-size:0.78rem;">Laba kotor</span><span class="kpi-value" style="font-size:1.25rem;color:var(--ok-ink);">${formatRupiah(rep.labaKotor)}</span></div>
      <div class="kpi-card is-sky"><span class="text-muted" style="font-size:0.78rem;">Biaya ops.</span><span class="kpi-value" style="font-size:1.25rem;color:var(--ink-muted);">${formatRupiah(rep.biayaOps)}</span></div>
      <div class="kpi-card is-red"><span class="text-muted" style="font-size:0.78rem;">Est. laba bersih</span><span class="kpi-value" style="font-size:1.25rem;color:${rep.estLabaBersih >= 0 ? 'var(--tomato-deep)' : 'var(--err-ink)'};">${formatRupiah(rep.estLabaBersih)}</span></div>
    </div>

    <div class="merchant-2col">
      <section class="paper-panel report-card-accent stack-sm">
        <div class="row-between">
          <h2 style="font-size:1.05rem;">Omzet per hari (Online vs Kasir)</h2>
          <div class="row-wrap" style="font-size:0.76rem;font-weight:700;">
            <span style="color:var(--tomato);">&#9632; Online</span>
            <span style="color:var(--butter-burnt);">&#9632; Kasir</span>
          </div>
        </div>
        ${renderOnlineVsPosChart(rep.dailySeries, { stacked: true })}
      </section>

      <section class="paper-panel report-card-accent stack-sm">
        <h2 style="font-size:1.05rem;">Jam ramai transaksi</h2>
        ${renderHourlyChart(rep.hourlyBuckets)}
      </section>
    </div>

    <section class="paper-panel stack-sm">
      <h2 style="font-size:1.05rem;">Riwayat perubahan harga dari simulasi</h2>
      <p class="text-muted" style="font-size:0.82rem;">Harga dan HPP sebelum/sesudah perubahan dari simulasi. Dampak laba harian adalah estimasi berdasarkan volume acuan yang disimpan, bukan hasil aktual.</p>
      <div class="data-table-wrap">
        <table class="data-table">
          <thead><tr><th>Waktu</th><th>Menu</th><th>Harga lama → baru</th><th>HPP lama → baru</th><th>Estimasi laba kotor/hari (sebelum → sesudah)</th><th>Skenario</th></tr></thead>
          <tbody>${tracking.priceHistory.length
            ? tracking.priceHistory.map((item) => `
              <tr>
                <td>${escapeHtml(formatDateTimeId(item.created_at))}</td>
                <td><strong>${escapeHtml(item.product_name || 'Menu')}</strong></td>
                <td>${formatRupiah(item.old_price)} → <strong>${formatRupiah(item.new_price)}</strong></td>
                <td>${formatRupiah(item.old_hpp)} → <strong>${formatRupiah(item.new_hpp)}</strong></td>
                <td>${item.estimated_daily_gross_before === null || item.estimated_daily_gross_before === undefined
                  ? 'Volume acuan tidak tersedia'
                  : `${formatRupiah(item.estimated_daily_gross_before)} → ${formatRupiah(item.estimated_daily_gross_after)}`}</td>
                <td>${escapeHtml(item.scenario_name || 'Tanpa acuan')}</td>
              </tr>`).join('')
            : '<tr><td colspan="6" class="text-muted">Belum ada perubahan harga dari simulasi.</td></tr>'}
          </tbody>
        </table>
      </div>
    </section>

    <section class="paper-panel stack-sm">
      <h2 style="font-size:1.05rem;">Peringatan hasil usaha</h2>
      <div class="data-table-wrap">
        <table class="data-table">
          <thead><tr><th>Waktu</th><th>Skenario</th><th>Target / hari</th><th>Aktual / hari</th><th>Selisih</th></tr></thead>
          <tbody>${tracking.alerts.length
            ? tracking.alerts.map((item) => `
              <tr>
                <td>${escapeHtml(formatDateTimeId(item.created_at))}</td>
                <td>${escapeHtml(item.scenario_name || 'Skenario acuan')}</td>
                <td>${formatRupiah(item.expected_daily_gross)}</td>
                <td>${formatRupiah(item.actual_daily_gross)}</td>
                <td class="text-err"><strong>${Number(item.deviation_pct).toLocaleString('id-ID')}%</strong></td>
              </tr>`).join('')
            : '<tr><td colspan="5" class="text-muted">Belum ada peringatan tercatat.</td></tr>'}
          </tbody>
        </table>
      </div>
    </section>

    <div class="merchant-2col">
      <section class="paper-panel stack-sm">
        <h2 style="font-size:1.05rem;">Produk terlaris</h2>
        <div class="data-table-wrap">
          <table class="data-table">
            <thead><tr><th>Produk</th><th>Terjual</th><th>Omzet</th><th>Margin</th></tr></thead>
            <tbody>
              ${
                rep.topProducts.length > 0
                  ? rep.topProducts
                      .map(
                        (p) => `
                    <tr>
                      <td><strong>${escapeHtml(p.nama)}</strong></td>
                      <td>${p.qty}</td>
                      <td>${formatRupiah(p.omzet)}</td>
                      <td><strong class="text-cobalt">${p.marginPct}%</strong></td>
                    </tr>
                  `
                      )
                      .join('')
                  : `<tr><td colspan="4" class="text-muted">Belum ada transaksi selesai &amp; lunas.</td></tr>`
              }
            </tbody>
          </table>
        </div>
      </section>

      <section class="paper-panel stack-md">
        <div class="row-between">
          <h2 style="font-size:1.05rem;">Biaya operasional (bulan ini)</h2>
          <strong>Total: ${formatRupiah(rep.totalMonthlyExpenses)}</strong>
        </div>

        <div class="stack-sm">
          ${
            rep.expenses.length > 0
              ? rep.expenses
                  .map(
                    (e) => `
                  <div class="row-between" style="padding-bottom:6px;border-bottom:1px solid var(--sand-line);font-size:0.88rem;">
                    <span>${escapeHtml(e.nama)} <small class="text-soft">(${escapeHtml(e.tanggal)})</small></span>
                    <strong>${formatRupiah(e.nominal)}</strong>
                  </div>
                `
                  )
                  .join('')
              : `<p class="text-muted" style="font-size:0.86rem;">Belum ada catatan biaya operasional.</p>`
          }
        </div>

        <form id="owner-expense-form" class="paper-well stack-sm">
          <strong style="font-size:0.86rem;">+ Tambah biaya operasional</strong>
          <div class="row-wrap">
            <input name="nama" class="input" style="flex:1.2;" placeholder="Mis. Gas & listrik" required />
            <input name="nominal" type="number" min="1000" class="input" style="flex:0.8;" placeholder="Nominal Rp" required />
          </div>
          <div class="row-between">
            <input name="tanggal" type="date" class="input" style="width:auto;" value="${todayDateStr()}" />
            <button type="submit" class="btn btn-sm btn-primary ${isAddingExpense ? 'is-loading' : ''}" ${isAddingExpense ? 'disabled' : ''}>
              ${isAddingExpense ? '<span class="spinner-dot"></span> Menyimpan…' : 'Simpan biaya'}
            </button>
          </div>
        </form>
      </section>
    </div>
  `;

  return renderMerchantShell('/owner/reports', 'Laporan penjualan & biaya', body);
}
