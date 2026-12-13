/**
 * pages/simulationPage.js — Dedicated Business Simulation & BEP Calculator (/owner/simulation)
 * Preserves full analytics (4 KPIs, Daily/Weekly/Monthly projection table, 3-scenario comparison,
 * price sensitivity chart) alongside Modal Awal & clear Indonesian inputs.
 */

import {
  fetchOwnerProducts,
  getProduct30DayAvgVolume,
  getStoreReport,
} from '../services/apiAdapter.js';
import { SECTION_ART } from '../foodArt.js';
import { renderScenarioComparisonChart, renderSensitivityChart } from '../components/charts.js';
import { renderEmptyState } from '../components/feedback.js';
import { renderMerchantShell } from '../components/shell.js';
import { escapeHtml, formatRupiah } from '../utils.js';
import { requireOwnerStore } from './merchantGuard.js';
import { renderOwnerSetupPage } from './merchantSetupPage.js';

export const simulationDraft = {
  storeId: null,
  productId: null,
  initialCapital: 5000000,
  newPrice: 0,
  ingredientCost: 0,
  productionCost: 0,
  variableCostPerUnit: 0,
  volumePerDay: 15,
  fixedCostMonthly: 3000000,
};

export function syncSimulationForProduct(storeId, product, monthlyExpenses = 3000000) {
  if (!product) return;
  const hpp = Number(product.hpp ?? 0);
  const avgVol = getProduct30DayAvgVolume(storeId, product.id).value;
  simulationDraft.storeId = storeId;
  simulationDraft.productId = product.id;
  simulationDraft.newPrice = Number(product.harga) || 15000;
  simulationDraft.ingredientCost = Math.round(hpp * 0.8);
  simulationDraft.productionCost = Math.max(0, hpp - Math.round(hpp * 0.8));
  simulationDraft.variableCostPerUnit = 0;
  simulationDraft.volumePerDay = avgVol || 15;
  simulationDraft.fixedCostMonthly = monthlyExpenses > 0 ? monthlyExpenses : 3000000;
}

export function renderOwnerSimulation() {
  const { store, errorHtml } = requireOwnerStore();
  if (errorHtml) return errorHtml;
  if (!store) return renderOwnerSetupPage();

  const products = fetchOwnerProducts(store.id).filter((p) => p.aktif);
  const rep = getStoreReport(store.id, { period: '30d' });
  const defaultProduct = products[0] || null;

  if (!defaultProduct) {
    return renderMerchantShell(
      '/owner/simulation',
      'Simulasi bisnis',
      renderEmptyState({
        title: 'Belum ada produk aktif untuk disimulasikan',
        description: 'Tambahkan minimal 1 produk aktif beserta HPP di Produk & Stok untuk menjalankan simulasi.',
        ctaLabel: 'Tambah Produk',
        ctaHref: '#/owner/products',
      })
    );
  }

  if (simulationDraft.storeId !== store.id || !products.some((p) => p.id === simulationDraft.productId)) {
    syncSimulationForProduct(store.id, defaultProduct, rep.totalMonthlyExpenses || 3000000);
  }

  const selectedProd = products.find((p) => p.id === simulationDraft.productId) || defaultProduct;
  const savedPrice = Number(selectedProd.harga) || 0;
  const savedHpp = selectedProd.hpp !== null && selectedProd.hpp !== undefined ? Number(selectedProd.hpp) : null;
  const avgVolInfo = getProduct30DayAvgVolume(store.id, selectedProd.id);
  const avgVol = avgVolInfo.value;

  const initialCapital = Math.max(0, Number(simulationDraft.initialCapital) || 0);
  const simPrice = Math.max(0, Number(simulationDraft.newPrice) || 0);
  const ingCost = Math.max(0, Number(simulationDraft.ingredientCost) || 0);
  const prodCost = Math.max(0, Number(simulationDraft.productionCost) || 0);
  const simUnitHpp = ingCost + prodCost;
  const varCostUnit = Math.max(0, Number(simulationDraft.variableCostPerUnit) || 0);
  const simVol = Math.max(1, Number(simulationDraft.volumePerDay) || 1);
  const fixedMonthly = Math.max(0, Number(simulationDraft.fixedCostMonthly) || 0);
  const fixedDaily = fixedMonthly / 30;

  const unitGrossMargin = simPrice - simUnitHpp;
  const unitContribution = simPrice - simUnitHpp - varCostUnit;
  const grossMarginPct = simPrice > 0 ? ((unitGrossMargin / simPrice) * 100).toFixed(1).replace('.', ',') : '0';

  const buildScenario = (label, multiplier, tag) => {
    const volDay = Math.max(1, Math.round(simVol * multiplier));
    const dailyRev = simPrice * volDay;
    const weeklyRev = dailyRev * 7;
    const monthlyRev = dailyRev * 30;
    const monthlyCogs = (simUnitHpp + varCostUnit) * volDay * 30;
    const monthlyGross = (simPrice - simUnitHpp) * volDay * 30;
    const monthlyNet = monthlyRev - monthlyCogs - fixedMonthly;
    const bepUnitsMonth = unitContribution > 0 ? Math.ceil(fixedMonthly / unitContribution) : null;
    const bepUnitsDay = unitContribution > 0 ? Math.ceil(fixedDaily / unitContribution) : null;
    const bepRevenueMonth = bepUnitsMonth !== null ? bepUnitsMonth * simPrice : null;
    const daysToBep = bepUnitsMonth !== null && volDay > 0 ? Math.ceil(bepUnitsMonth / volDay) : null;
    const paybackMonths = initialCapital > 0 && monthlyNet > 0 ? (initialCapital / monthlyNet).toFixed(1).replace('.', ',') : null;
    return {
      label,
      tag,
      multiplier,
      volDay,
      dailyRevenue: dailyRev,
      weeklyRevenue: weeklyRev,
      monthlyRevenue: monthlyRev,
      monthlyCogs,
      monthlyGross,
      monthlyNetProfit: monthlyNet,
      bepUnitsMonth,
      bepUnitsDay,
      bepRevenueMonth,
      daysToBep,
      paybackMonths,
    };
  };

  const conservative = buildScenario('Konservatif', 0.75, '75% target');
  const realistic = buildScenario('Realistis', 1.0, '100% target');
  const optimistic = buildScenario('Optimistis', 1.3, '130% target');
  const scenarios = [conservative, realistic, optimistic];

  const sensitivitySteps = [-2000, -1000, 0, 1000, 2000].map((offset) => {
    const p = Math.max(1000, simPrice + offset);
    return {
      price: p,
      profit: (p - simUnitHpp - varCostUnit) * simVol,
      isSelected: offset === 0,
    };
  });

  const avgVolSourceLabel =
    avgVolInfo.source === 'rpc' || avgVolInfo.source === 'orders-cache' || avgVolInfo.source === 'demo-orders'
      ? `Data 30 hari tercatat: ${avgVol} porsi/hari`
      : `Estimasi awal (belum ada transaksi 30 hari): ${avgVol} porsi/hari`;

  const body = `
    <div class="merchant-page-opener reveal-card">
      <div class="row-wrap" style="gap:14px;">
        <div class="cartoon-mini-svg" style="width:74px;height:56px;">${SECTION_ART.simulationTarget}</div>
        <div>
          <strong style="font-size:1.05rem;color:var(--ink);">Kalkulator Ekonomi &amp; Titik Impas</strong>
          <div class="text-muted" style="font-size:0.82rem;">Atur modal awal, HPP, harga jual, &amp; target harian untuk 3 skenario BEP.</div>
        </div>
      </div>
      <div class="row-wrap" style="gap:6px;">
        <span class="badge badge-warn">3 Skenario</span>
        <span class="badge badge-ok">BEP Otomatis</span>
      </div>
    </div>

    <div class="notice-banner is-warn" style="border-style:dashed;">
      <div>
        <strong>Estimasi Berbasis Asumsi.</strong>
        <span> Data produk &amp; biaya diambil dari toko; sesuaikan Modal Awal, Harga, HPP, &amp; Target untuk menghitung BEP.</span>
      </div>
    </div>

    <div class="simulation-split">
      <section class="paper-panel paper-panel-accent-red stack-md">
        <div class="row-between">
          <h2 style="font-size:1.1rem;">Parameter Simulasi</h2>
          <button type="button" class="btn btn-sm btn-outline" data-action="sim-reset">Reset ke Data Toko</button>
        </div>

        <div class="field">
          <label class="field-label" for="sim-prod">Produk Acuan</label>
          <select id="sim-prod" class="select" data-action="sim-product">
            ${products.map((p) => `<option value="${escapeHtml(p.id)}" ${p.id === selectedProd.id ? 'selected' : ''}>${escapeHtml(p.nama)}</option>`).join('')}
          </select>
          <span class="field-hint">${escapeHtml(avgVolSourceLabel)}</span>
        </div>

        <div class="paper-well stack-sm" style="gap:6px;">
          <div class="row-between" style="font-size:0.82rem;">
            <span class="text-muted">Harga tersimpan:</span>
            <strong>${formatRupiah(savedPrice)}</strong>
          </div>
          <div class="row-between" style="font-size:0.82rem;">
            <span class="text-muted">HPP tersimpan:</span>
            <strong>${savedHpp !== null ? formatRupiah(savedHpp) : 'Belum diisi'}</strong>
          </div>
          <div class="row-between" style="font-size:0.82rem;">
            <span class="text-muted">Biaya ops. tercatat bulan ini:</span>
            <strong>${formatRupiah(rep.totalMonthlyExpenses || 0)}</strong>
          </div>
        </div>

        <div class="field">
          <label class="field-label" for="sim-capital">Modal Awal Usaha / Alat (Rp)</label>
          <input id="sim-capital" type="number" step="250000" min="0" class="input" value="${escapeHtml(simulationDraft.initialCapital)}" data-action="sim-input" data-field="initialCapital" />
          <span class="field-hint">Opsional, untuk hitung estimasi balik modal awal.</span>
        </div>

        <div class="field">
          <label class="field-label" for="sim-new-price">Harga Jual Simulasi (Rp)</label>
          <input id="sim-new-price" type="number" step="500" min="500" class="input" value="${escapeHtml(simulationDraft.newPrice)}" data-action="sim-input" data-field="newPrice" />
        </div>

        <div class="row-wrap">
          <div class="field" style="flex:1;">
            <label class="field-label" for="sim-ing">Biaya Bahan / Unit (Rp)</label>
            <input id="sim-ing" type="number" step="500" min="0" class="input" value="${escapeHtml(simulationDraft.ingredientCost)}" data-action="sim-input" data-field="ingredientCost" />
          </div>
          <div class="field" style="flex:1;">
            <label class="field-label" for="sim-prod-cost">Produksi Tambahan (Rp)</label>
            <input id="sim-prod-cost" type="number" step="500" min="0" class="input" value="${escapeHtml(simulationDraft.productionCost)}" data-action="sim-input" data-field="productionCost" />
          </div>
        </div>

        <div class="paper-well row-between" style="padding:10px 12px;font-size:0.86rem;">
          <span>Total HPP Simulasi / Unit</span>
          <strong class="text-cobalt">${formatRupiah(simUnitHpp)}</strong>
        </div>

        <div class="field">
          <label class="field-label" for="sim-vol">
            <span>Target Penjualan / Hari</span>
            <strong class="text-cobalt">${simVol} porsi</strong>
          </label>
          <input id="sim-vol" type="range" min="1" max="250" step="1" value="${simVol}" data-action="sim-input" data-field="volumePerDay" style="accent-color:var(--tomato);" />
          <input id="sim-vol-num" type="number" min="1" max="1000" class="input" value="${escapeHtml(simulationDraft.volumePerDay)}" data-action="sim-input" data-field="volumePerDay" aria-label="Target penjualan per hari angka" />
        </div>

        <div class="row-wrap">
          <div class="field" style="flex:1;">
            <label class="field-label" for="sim-fixed">Biaya Tetap / Bulan (Rp)</label>
            <input id="sim-fixed" type="number" step="50000" min="0" class="input" value="${escapeHtml(simulationDraft.fixedCostMonthly)}" data-action="sim-input" data-field="fixedCostMonthly" />
          </div>
          <div class="field" style="flex:1;">
            <label class="field-label" for="sim-var">Biaya Variabel / Unit (Rp)</label>
            <input id="sim-var" type="number" step="100" min="0" class="input" value="${escapeHtml(simulationDraft.variableCostPerUnit)}" data-action="sim-input" data-field="variableCostPerUnit" />
          </div>
        </div>
      </section>

      <div class="stack-md">
        <div class="kpi-grid-4">
          <div class="kpi-card is-yellow">
            <span class="text-muted" style="font-size:0.78rem;">Laba / Unit (Sebelum Var.)</span>
            <span class="kpi-value" style="color:${unitGrossMargin >= 0 ? 'var(--ok-ink)' : 'var(--err-ink)'};">${formatRupiah(unitGrossMargin)}</span>
            <span class="text-soft" style="font-size:0.76rem;">Margin kotor ${grossMarginPct}%</span>
          </div>
          <div class="kpi-card is-mint">
            <span class="text-muted" style="font-size:0.78rem;">Kontribusi / Unit</span>
            <span class="kpi-value">${formatRupiah(unitContribution)}</span>
            <span class="text-soft" style="font-size:0.76rem;">Setelah biaya variabel</span>
          </div>
          <div class="kpi-card is-red">
            <span class="text-muted" style="font-size:0.78rem;">Titik Impas (BEP / Bln)</span>
            <span class="kpi-value">${realistic.bepUnitsMonth !== null ? `${realistic.bepUnitsMonth} porsi` : 'Rugi / Unit'}</span>
            <span class="text-soft" style="font-size:0.76rem;">${realistic.bepRevenueMonth !== null ? `Omzet ${formatRupiah(realistic.bepRevenueMonth)}` : 'Naikkan harga / turunkan HPP'}</span>
          </div>
          <div class="kpi-card">
            <span class="text-muted" style="font-size:0.78rem;">Estimasi Capai BEP</span>
            <span class="kpi-value">${realistic.daysToBep !== null ? `${realistic.daysToBep} hari` : '-'}</span>
            <span class="text-soft" style="font-size:0.76rem;">${realistic.paybackMonths ? `Modal awal ~${realistic.paybackMonths} bln` : `Pada ${simVol} porsi/hari`}</span>
          </div>
        </div>

        <section class="paper-panel stack-md">
          <div class="row-between">
            <h2 style="font-size:1.08rem;">Proyeksi Pendapatan &amp; Estimasi Keuntungan</h2>
            <span class="badge badge-warn">Estimasi Asumsi</span>
          </div>
          <div class="data-table-wrap">
            <table class="data-table">
              <thead>
                <tr>
                  <th>Rentang</th>
                  <th>Volume</th>
                  <th>Proyeksi Omzet</th>
                  <th>Total HPP + Var.</th>
                  <th>Biaya Tetap</th>
                  <th>Est. Laba Bersih</th>
                </tr>
              </thead>
              <tbody>
                <tr>
                  <td><strong>Harian (1 hari)</strong></td>
                  <td>${realistic.volDay} porsi</td>
                  <td>${formatRupiah(realistic.dailyRevenue)}</td>
                  <td>${formatRupiah((simUnitHpp + varCostUnit) * realistic.volDay)}</td>
                  <td>${formatRupiah(fixedDaily)}</td>
                  <td><strong class="${realistic.dailyRevenue - (simUnitHpp + varCostUnit) * realistic.volDay - fixedDaily >= 0 ? 'text-ok' : 'text-err'}">${formatRupiah(realistic.dailyRevenue - (simUnitHpp + varCostUnit) * realistic.volDay - fixedDaily)}</strong></td>
                </tr>
                <tr>
                  <td><strong>Mingguan (7 hari)</strong></td>
                  <td>${realistic.volDay * 7} porsi</td>
                  <td>${formatRupiah(realistic.weeklyRevenue)}</td>
                  <td>${formatRupiah((simUnitHpp + varCostUnit) * realistic.volDay * 7)}</td>
                  <td>${formatRupiah(fixedDaily * 7)}</td>
                  <td><strong class="${realistic.weeklyRevenue - (simUnitHpp + varCostUnit) * realistic.volDay * 7 - fixedDaily * 7 >= 0 ? 'text-ok' : 'text-err'}">${formatRupiah(realistic.weeklyRevenue - (simUnitHpp + varCostUnit) * realistic.volDay * 7 - fixedDaily * 7)}</strong></td>
                </tr>
                <tr class="is-selected-row">
                  <td><strong>Bulanan (30 hari)</strong></td>
                  <td>${realistic.volDay * 30} porsi</td>
                  <td><strong>${formatRupiah(realistic.monthlyRevenue)}</strong></td>
                  <td>${formatRupiah(realistic.monthlyCogs)}</td>
                  <td>${formatRupiah(fixedMonthly)}</td>
                  <td><strong class="${realistic.monthlyNetProfit >= 0 ? 'text-ok' : 'text-err'}">${formatRupiah(realistic.monthlyNetProfit)}</strong></td>
                </tr>
              </tbody>
            </table>
          </div>
        </section>

        <section class="paper-panel stack-md">
          <div class="row-between">
            <div>
              <h2 style="font-size:1.08rem;">Perbandingan 3 Skenario Bisnis (Bulanan)</h2>
              <p class="text-muted" style="font-size:0.82rem;">Konservatif (75% target), Realistis (100%), dan Optimistis (130%).</p>
            </div>
            <div class="row-wrap" style="font-size:0.76rem;font-weight:700;">
              <span style="color:var(--butter-burnt);">&#9632; Omzet</span>
              <span style="color:var(--tomato);">&#9632; Est. Laba Bersih</span>
            </div>
          </div>

          <div class="sim-scenario-grid">
            ${scenarios
              .map(
                (sc, idx) => `
              <div class="sim-scenario-card ${idx === 1 ? 'is-realistic' : idx === 2 ? 'is-optimistic' : ''}">
                <div class="row-between">
                  <strong>${escapeHtml(sc.label)}</strong>
                  <span class="badge ${idx === 1 ? 'badge-warn' : idx === 2 ? 'badge-cobalt' : 'badge-muted'}">${escapeHtml(sc.tag)}</span>
                </div>
                <div style="font-size:0.84rem;" class="stack-sm">
                  <div class="row-between"><span class="text-muted">Target/hari</span><strong>${sc.volDay} porsi</strong></div>
                  <div class="row-between"><span class="text-muted">Omzet/bln</span><strong>${formatRupiah(sc.monthlyRevenue)}</strong></div>
                  <div class="row-between"><span class="text-muted">Total biaya/bln</span><strong>${formatRupiah(sc.monthlyCogs + fixedMonthly)}</strong></div>
                  <div class="row-between" style="border-top:1px solid var(--sand-line);padding-top:6px;">
                    <span>Est. Laba Bersih</span>
                    <strong class="${sc.monthlyNetProfit >= 0 ? 'text-ok' : 'text-err'}">${formatRupiah(sc.monthlyNetProfit)}</strong>
                  </div>
                  <div class="row-between"><span class="text-muted">BEP</span><strong>${sc.bepUnitsMonth !== null ? `${sc.bepUnitsMonth} unit (${sc.daysToBep} hr)` : '-'}</strong></div>
                  ${sc.paybackMonths ? `<div class="row-between"><span class="text-muted">Balik Modal Awal</span><strong>~${sc.paybackMonths} bln</strong></div>` : ''}
                </div>
              </div>
            `
              )
              .join('')}
          </div>

          ${renderScenarioComparisonChart(scenarios)}
        </section>

        <section class="paper-panel stack-sm">
          <h2 style="font-size:1.05rem;">Sensitivitas Laba Kontribusi Harian terhadap Harga (Target ${simVol} porsi)</h2>
          ${renderSensitivityChart(sensitivitySteps)}
        </section>
      </div>
    </div>
  `;

  return renderMerchantShell('/owner/simulation', 'Simulasi bisnis', body);
}
