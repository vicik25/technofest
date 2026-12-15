/**
 * pages/simulationPage.js — Dedicated Business Simulation & BEP Calculator (/owner/simulation)
 * Provides single-menu and store-wide price scenarios, menu summaries, and daily BEP progress.
 */

import {
  fetchOwnerProducts,
  getSimulationTracking,
  getProduct30DayAvgVolume,
  getStoreReport,
} from '../services/apiAdapter.js';
import { SECTION_ART } from '../foodArt.js';
import { renderDailyBepProgress, renderScenarioComparisonChart } from '../components/charts.js';
import { renderEmptyState } from '../components/feedback.js';
import { renderMerchantShell } from '../components/shell.js';
import { escapeHtml, formatDateTimeId, formatRupiah } from '../utils.js';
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
  scope: 'single',
  tab: 'scenario',
  priceChangePercent: 10,
  selectedProductIds: null,
  hppEdited: false,
  alertSettingsStoreId: null,
  alertEnabledDraft: false,
  alertThresholdDraft: 20,
  scenarioNameDraft: '',
};

const OBSERVED_VOLUME_SOURCES = new Set(['rpc', 'orders-cache', 'demo-orders']);

export function roundSimulationPrice(price) {
  const amount = Number(price);
  if (!Number.isFinite(amount) || amount <= 0) return 0;
  return Math.max(500, Math.round(amount / 500) * 500);
}

export function getPriceChangeVerdict(currentProfit, scenarioProfit, unitMargin = null, hasBaseline = true) {
  if (unitMargin !== null && unitMargin <= 0) {
    return {
      status: 'loss',
      title: 'Rugi',
      message: 'Dengan harga dan HPP ini, setiap porsi merugi.',
      safeDropPercent: null,
    };
  }
  if (!hasBaseline || currentProfit === null || !Number.isFinite(currentProfit)) {
    return {
      status: 'insufficient',
      title: 'Data belum cukup',
      message: 'Lengkapi HPP dan target penjualan sebelum menilai perubahan ini.',
      safeDropPercent: null,
    };
  }
  if (!Number.isFinite(scenarioProfit) || scenarioProfit <= 0) {
    return {
      status: 'loss',
      title: 'Rugi',
      message: 'Skenario ini tidak menghasilkan laba kotor positif.',
      safeDropPercent: null,
    };
  }
  if (currentProfit <= 0) {
    return {
      status: 'risk',
      title: 'Perlu evaluasi',
      message: 'Laba kotor saat ini belum positif; pastikan volume dan HPP benar sebelum mengambil keputusan.',
      safeDropPercent: null,
    };
  }
  if (Math.abs(scenarioProfit - currentProfit) < 1) {
    return {
      status: 'safe',
      title: 'Tidak berubah',
      message: 'Perubahan ini tidak mengubah laba kotor pada volume yang sama.',
      safeDropPercent: 0,
    };
  }

  const safeDropPercent = (1 - currentProfit / scenarioProfit) * 100;
  if (safeDropPercent >= 10) {
    return {
      status: 'safe',
      title: 'Aman',
      message: `Laba kotor tetap setara selama penjualan tidak turun lebih dari ${Math.floor(safeDropPercent)}%.`,
      safeDropPercent,
    };
  }
  if (safeDropPercent >= 0) {
    return {
      status: 'risk',
      title: 'Berisiko',
      message: `Batas aman penurunan hanya ${Math.floor(safeDropPercent)}%; ambang aman sementara adalah 10%.`,
      safeDropPercent,
    };
  }

  const requiredGrowth = Math.ceil((currentProfit / scenarioProfit - 1) * 100);
  return {
    status: 'risk',
    title: 'Berisiko',
    message: `Penjualan perlu naik sekitar ${requiredGrowth}% agar laba kotor menyamai kondisi sekarang.`,
    safeDropPercent,
  };
}

export function getSimulationPriceChanges(products) {
  const activeProducts = products.filter((product) => product.aktif);
  if (simulationDraft.scope === 'single') {
    const product = activeProducts.find((item) => item.id === simulationDraft.productId);
    if (!product) return [];
    if ((product.hpp === null || product.hpp === undefined || product.hpp === '') && !simulationDraft.hppEdited) {
      throw new Error('Isi HPP menu terlebih dahulu sebelum menerapkan skenario harga.');
    }
    const price = roundSimulationPrice(simulationDraft.newPrice);
    const hpp = Number(simulationDraft.ingredientCost || 0) + Number(simulationDraft.productionCost || 0);
    if (!price) throw new Error('Harga simulasi harus lebih dari Rp0.');
    if (!Number.isFinite(hpp) || hpp < 0) throw new Error('HPP simulasi harus berupa angka nol atau lebih.');
    const savedHpp = product.hpp === null || product.hpp === undefined || product.hpp === '' ? null : Number(product.hpp);
    return [{ product, price, hpp }].filter(
      (change) => change.price !== Number(change.product.harga) || change.hpp !== savedHpp
    );
  }

  const selectedIds = new Set(simulationDraft.selectedProductIds || activeProducts.map((product) => product.id));
  const percent = Number(simulationDraft.priceChangePercent);
  if (!Number.isFinite(percent) || percent < -90 || percent > 200) {
    throw new Error('Perubahan harga harus antara -90% dan 200%.');
  }
  return activeProducts
    .filter((product) => selectedIds.has(product.id))
    .filter((product) => product.hpp !== null && product.hpp !== undefined && product.hpp !== '')
    .filter((product) => Number.isFinite(Number(product.hpp)) && Number(product.hpp) >= 0)
    .map((product) => ({
      product,
      price: roundSimulationPrice(Number(product.harga) * (1 + percent / 100)),
      hpp: Number(product.hpp),
    }))
    .filter((change) => change.price > 0 && change.price !== Number(change.product.harga));
}

export function syncSimulationForProduct(storeId, product, monthlyExpenses = 3000000) {
  if (!product) return;
  const hpp = Number(product.hpp ?? 0);
  const avgVol = getProduct30DayAvgVolume(storeId, product.id).value;
  simulationDraft.storeId = storeId;
  simulationDraft.productId = product.id;
  simulationDraft.newPrice = Number(product.harga) || 15000;
  simulationDraft.ingredientCost = Math.round(hpp * 0.8);
  simulationDraft.productionCost = Math.max(0, hpp - Math.round(hpp * 0.8));
  simulationDraft.hppEdited = product.hpp !== null && product.hpp !== undefined && product.hpp !== '';
  simulationDraft.variableCostPerUnit = 0;
  simulationDraft.volumePerDay = avgVol > 0 ? Math.max(0.01, Number(avgVol.toFixed(2))) : 15;
  simulationDraft.fixedCostMonthly = monthlyExpenses > 0 ? monthlyExpenses : 3000000;
}

export function buildSimulationBaseline(storeId, products) {
  const activeProducts = products.filter((product) => product.aktif);
  const fixedCostMonthly = Math.max(0, Number(simulationDraft.fixedCostMonthly) || 0);

  if (simulationDraft.scope === 'single') {
    const product = activeProducts.find((item) => item.id === simulationDraft.productId);
    if (!product) throw new Error('Pilih menu aktif untuk disimpan sebagai skenario acuan.');
    if ((product.hpp === null || product.hpp === undefined || product.hpp === '') && !simulationDraft.hppEdited) {
      throw new Error('Isi HPP menu terlebih dahulu sebelum menyimpan skenario acuan.');
    }
    const price = roundSimulationPrice(simulationDraft.newPrice);
    const hpp = Number(simulationDraft.ingredientCost || 0) + Number(simulationDraft.productionCost || 0);
    const volume = Number(simulationDraft.volumePerDay);
    if (!price || !Number.isFinite(hpp) || hpp < 0 || !Number.isFinite(volume) || volume <= 0) {
      throw new Error('Lengkapi harga, HPP, dan target penjualan yang valid.');
    }
    const dailyGross = (price - hpp) * volume;
    return {
      name: `Acuan satu menu: ${product.nama}`,
      scope: 'single',
      baseline: {
        expected_daily_gross_profit: dailyGross,
        expected_daily_revenue: price * volume,
        expected_daily_volume: volume,
        fixed_cost_monthly: fixedCostMonthly,
        products: [{ product_id: product.id, name: product.nama, price, hpp, volume_per_day: volume }],
      },
    };
  }

  const selectedIds = new Set(simulationDraft.selectedProductIds || activeProducts.map((product) => product.id));
  const percent = Number(simulationDraft.priceChangePercent);
  if (!Number.isFinite(percent) || percent < -90 || percent > 200) {
    throw new Error('Perubahan harga harus antara -90% dan 200%.');
  }
  const rows = activeProducts
    .filter((product) => selectedIds.has(product.id))
    .map((product) => {
      const hpp = Number(product.hpp);
      const volume = getObservedVolume(product.id, storeId).observedValue;
      const price = roundSimulationPrice(Number(product.harga) * (1 + percent / 100));
      return { product, hpp, volume, price };
    })
    .filter((row) => row.price > 0 && Number.isFinite(row.hpp) && row.hpp >= 0 && row.volume > 0);
  const dailyGross = rows.reduce((sum, row) => sum + (row.price - row.hpp) * row.volume, 0);
  const dailyRevenue = rows.reduce((sum, row) => sum + row.price * row.volume, 0);
  const dailyVolume = rows.reduce((sum, row) => sum + row.volume, 0);
  return {
    name: `Acuan seluruh toko (${percent}% harga terpilih)`,
    scope: 'store',
    baseline: {
      expected_daily_gross_profit: dailyGross,
      expected_daily_revenue: dailyRevenue,
      expected_daily_volume: dailyVolume,
      fixed_cost_monthly: fixedCostMonthly,
      products: rows.map(({ product, price, hpp, volume }) => ({
        product_id: product.id,
        name: product.nama,
        price,
        hpp,
        volume_per_day: volume,
      })),
    },
  };
}

function getObservedVolume(productId, storeId) {
  const info = getProduct30DayAvgVolume(storeId, productId);
  const value = Number(info.value);
  return {
    ...info,
    observedValue:
      OBSERVED_VOLUME_SOURCES.has(info.source) && Number.isFinite(value) && value > 0 ? value : 0,
  };
}

function getMedian(values) {
  if (!values.length) return 0;
  const sorted = [...values].sort((a, b) => a - b);
  const middle = Math.floor(sorted.length / 2);
  return sorted.length % 2 ? sorted[middle] : (sorted[middle - 1] + sorted[middle]) / 2;
}

function formatSimulationVolume(value) {
  return Number(value).toLocaleString('id-ID', { maximumFractionDigits: 2 });
}

export function buildSimulationHelpModalHtml() {
  return `
    <div class="row-between">
      <h2 class="font-display" style="font-size:1.2rem;color:var(--ink);">Panduan istilah simulasi</h2>
      <button type="button" class="btn btn-sm btn-outline" data-action="close-modal">Tutup</button>
    </div>
    <p class="text-muted" style="font-size:0.86rem;">Simulasi membantu membandingkan pilihan, bukan meramalkan penjualan. Hasilnya mengikuti angka yang Anda masukkan.</p>

    <section class="paper-well stack-sm">
      <strong>Angka yang bisa diubah</strong>
      <p class="text-muted" style="font-size:0.84rem;"><strong>HPP per unit</strong> adalah biaya untuk membuat satu porsi, seperti bahan dan proses produksi. Total HPP simulasi menjumlahkan biaya bahan dan produksi tambahan.</p>
      <p class="text-muted" style="font-size:0.84rem;"><strong>Biaya variabel per unit</strong> adalah biaya tambahan yang muncul setiap porsi terjual, misalnya kemasan atau komisi platform. Jangan masukkan biaya yang sudah dihitung dalam HPP dua kali.</p>
      <p class="text-muted" style="font-size:0.84rem;"><strong>Biaya tetap per bulan</strong> adalah biaya toko yang tidak banyak berubah mengikuti jumlah porsi, seperti sewa. Nilai awal dari biaya tercatat atau perkiraan perlu disesuaikan jika belum lengkap.</p>
      <p class="text-muted" style="font-size:0.84rem;"><strong>Target penjualan per hari</strong> adalah asumsi jumlah porsi yang terjual. Jika ada transaksi 30 hari, angka awal memakai rata-rata transaksi tersebut; jika belum ada, angka awal hanya perkiraan.</p>
    </section>

    <section class="paper-well stack-sm">
      <strong>Cara membaca hasil</strong>
      <p class="text-muted" style="font-size:0.84rem;"><strong>Omzet</strong> adalah harga jual dikali jumlah porsi, sebelum biaya dikurangi.</p>
      <p class="text-muted" style="font-size:0.84rem;"><strong>Laba per unit (sebelum biaya variabel)</strong> adalah harga jual dikurangi HPP. <strong>Margin kotor</strong> adalah laba tersebut sebagai persentase dari harga jual.</p>
      <p class="text-muted" style="font-size:0.84rem;"><strong>Kontribusi per unit</strong> adalah harga jual dikurangi HPP dan biaya variabel. Nilai ini membantu menutup biaya tetap.</p>
      <p class="text-muted" style="font-size:0.84rem;"><strong>BEP / titik impas</strong> adalah perkiraan jumlah porsi untuk menutup biaya tetap: biaya tetap bulanan dibagi kontribusi per unit. Jika kontribusi nol atau negatif, BEP tidak dapat dicapai dengan harga dan biaya saat ini.</p>
      <p class="text-muted" style="font-size:0.84rem;"><strong>Estimasi laba bersih</strong> adalah omzet dikurangi HPP, biaya variabel, dan biaya tetap. <strong>Estimasi capai BEP</strong> membandingkan jumlah porsi BEP dengan target penjualan harian; hasil aktual bisa berbeda.</p>
      <p class="text-muted" style="font-size:0.84rem;"><strong>Balik modal awal</strong> memperkirakan berapa bulan untuk menutup modal awal dari estimasi laba bersih bulanan. Angka ini hanya tersedia jika laba bersihnya positif.</p>
    </section>

    <section class="paper-well stack-sm">
      <strong>Skenario dan ringkasan</strong>
      <p class="text-muted" style="font-size:0.84rem;"><strong>Konservatif, realistis, optimistis</strong> memakai 75%, 100%, dan 130% dari target penjualan harian. Ini perbandingan asumsi, bukan prediksi.</p>
      <p class="text-muted" style="font-size:0.84rem;"><strong>Ringkasan semua menu</strong> membandingkan transaksi 30 hari. Median dan label di atas/bawah hanya membandingkan menu di toko Anda, bukan jaminan suatu menu akan laris.</p>
      <p class="text-muted" style="font-size:0.84rem;"><strong>Skenario seluruh toko</strong> mengubah harga menu terpilih dengan persentase sama dan menganggap volume penjualan tetap. Periksa HPP serta biaya yang belum tercatat sebelum mengambil keputusan.</p>
    </section>
  `;
}

export function renderOwnerSimulation() {
  const { store, errorHtml } = requireOwnerStore();
  if (errorHtml) return errorHtml;
  if (!store) return renderOwnerSetupPage();

  const products = fetchOwnerProducts(store.id).filter((p) => p.aktif);
  const rep = getStoreReport(store.id, { period: '30d' });
  const todayReport = getStoreReport(store.id, { period: 'today' });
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
  const simVol = Math.max(0.01, Number(simulationDraft.volumePerDay) || 0.01);
  const fixedMonthly = Math.max(0, Number(simulationDraft.fixedCostMonthly) || 0);
  const fixedDaily = fixedMonthly / 30;

  const unitGrossMargin = simPrice - simUnitHpp;
  const unitContribution = simPrice - simUnitHpp - varCostUnit;
  const grossMarginPct = simPrice > 0 ? ((unitGrossMargin / simPrice) * 100).toFixed(1).replace('.', ',') : '0';

  const buildScenario = (label, multiplier, tag) => {
    const volDay = Math.max(0.01, Number((simVol * multiplier).toFixed(2)));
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

  const singleCurrentProfit = savedHpp === null ? null : (savedPrice - savedHpp) * simVol;
  const singleScenarioProfit = (simPrice - simUnitHpp) * simVol;
  const singleVerdict = getPriceChangeVerdict(
    singleCurrentProfit,
    singleScenarioProfit,
    simPrice - simUnitHpp,
    savedHpp !== null || simulationDraft.hppEdited
  );
  const storeRows = products.map((product) => {
    const volumeInfo = getObservedVolume(product.id, store.id);
    const price = Number(product.harga) || 0;
    const hpp = product.hpp === null || product.hpp === undefined || product.hpp === '' ? null : Number(product.hpp);
    return {
      product,
      volumeInfo,
      volume: volumeInfo.observedValue,
      price,
      hpp,
      margin: hpp === null ? null : price - hpp,
      marginPct: hpp === null || price <= 0 ? null : ((price - hpp) / price) * 100,
    };
  });
  const selectedIds = new Set(simulationDraft.selectedProductIds || products.map((product) => product.id));
  const storeCurrentProfit = storeRows.reduce(
    (sum, row) => sum + (row.hpp === null ? 0 : (row.price - row.hpp) * row.volume),
    0
  );
  const storeScenarioRows = storeRows.map((row) => {
    const proposedPrice = selectedIds.has(row.product.id)
      ? roundSimulationPrice(row.price * (1 + (Number(simulationDraft.priceChangePercent) || 0) / 100))
      : row.price;
    return {
      ...row,
      proposedPrice,
      proposedGross: row.hpp === null ? 0 : (proposedPrice - row.hpp) * row.volume,
    };
  });
  const storeScenarioProfit = storeScenarioRows.reduce((sum, row) => sum + row.proposedGross, 0);
  const storeHasBaseline = storeRows.some((row) => row.hpp !== null && row.volume > 0);
  const storeVerdict = getPriceChangeVerdict(storeCurrentProfit, storeScenarioProfit, null, storeHasBaseline);
  const summaryRows = [...storeRows].sort((a, b) => b.volume - a.volume || a.product.nama.localeCompare(b.product.nama));
  const summaryData = summaryRows.filter((row) => row.hpp !== null && row.volume > 0);
  const medianVolume = getMedian(summaryData.map((row) => row.volume));
  const totalDailyRevenue = summaryData.reduce((sum, row) => sum + row.price * row.volume, 0);
  const totalDailyGross = summaryData.reduce((sum, row) => sum + (row.price - row.hpp) * row.volume, 0);
  const averageMarginPct = totalDailyRevenue > 0 ? (totalDailyGross / totalDailyRevenue) * 100 : 0;
  const selectedForApply = storeScenarioRows.filter(
    (row) => selectedIds.has(row.product.id) && row.hpp !== null && row.proposedPrice !== row.price
  ).length;
  const tracking = getSimulationTracking(store.id);
  if (simulationDraft.alertSettingsStoreId !== store.id) {
    simulationDraft.alertSettingsStoreId = store.id;
    simulationDraft.alertEnabledDraft = Boolean(tracking.settings.alerts_enabled);
    simulationDraft.alertThresholdDraft = Number(tracking.settings.deviation_threshold_pct) || 20;
    simulationDraft.scenarioNameDraft = '';
  }
  const activeScenario = tracking.scenarios.find((scenario) => scenario.aktif);

  const avgVolSourceLabel =
    OBSERVED_VOLUME_SOURCES.has(avgVolInfo.source) && Number(avgVol) > 0
      ? `Data 30 hari tercatat: ${formatSimulationVolume(avgVol)} porsi/hari`
      : `Belum ada data transaksi 30 hari; ${formatSimulationVolume(simVol)} porsi/hari adalah asumsi awal yang dapat diubah.`;

  const singleCanApply =
    (savedHpp !== null || simulationDraft.hppEdited) &&
    roundSimulationPrice(simPrice) > 0 &&
    (roundSimulationPrice(simPrice) !== savedPrice || simUnitHpp !== savedHpp);
  const storeScenarioMonthlyNet = storeScenarioProfit * 30 - fixedMonthly;
  const singleScenarioMarkup = `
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
            <strong class="text-cobalt">${formatSimulationVolume(simVol)} porsi</strong>
          </label>
          <input id="sim-vol" type="range" min="0.01" max="1000" step="0.01" value="${simVol}" data-action="sim-input" data-field="volumePerDay" style="accent-color:var(--tomato);" />
          <input id="sim-vol-num" type="number" min="0.01" max="1000" step="0.01" class="input" value="${escapeHtml(simulationDraft.volumePerDay)}" data-action="sim-input" data-field="volumePerDay" aria-label="Target penjualan per hari angka" />
        </div>

        <div class="row-wrap">
          <div class="field" style="flex:1;">
            <label class="field-label" for="sim-fixed">Biaya Tetap / Bulan (Rp)</label>
            <input id="sim-fixed" type="number" step="50000" min="0" class="input" value="${escapeHtml(simulationDraft.fixedCostMonthly)}" data-action="sim-input" data-field="fixedCostMonthly" />
            <span class="field-hint">${rep.totalMonthlyExpenses > 0 ? 'Nilai awal dari biaya tercatat bulan ini; sesuaikan bila belum lengkap.' : 'Perkiraan awal Rp3.000.000; ganti dengan biaya tetap toko yang sebenarnya.'}</span>
          </div>
          <div class="field" style="flex:1;">
            <label class="field-label" for="sim-var">Biaya Variabel / Unit (Rp)</label>
            <input id="sim-var" type="number" step="100" min="0" class="input" value="${escapeHtml(simulationDraft.variableCostPerUnit)}" data-action="sim-input" data-field="variableCostPerUnit" />
          </div>
        </div>
      </section>

      <div class="stack-md">
        <section class="paper-panel stack-sm" style="border-left:5px solid ${singleVerdict.status === 'safe' ? 'var(--ok-ink)' : singleVerdict.status === 'loss' ? 'var(--err-ink)' : 'var(--tomato)'};">
          <div class="row-between">
            <h2 style="font-size:1.04rem;">Keputusan harga</h2>
            <span class="badge ${singleVerdict.status === 'safe' ? 'badge-ok' : singleVerdict.status === 'loss' ? 'badge-err' : 'badge-warn'}">${singleVerdict.title}</span>
          </div>
          <p class="text-muted" style="font-size:0.86rem;">${escapeHtml(singleVerdict.message)}</p>
          <p class="text-soft" style="font-size:0.76rem;">Verdict memakai laba kotor dan ambang aman sementara 10%; validasi dulu dengan data penjualan nyata.</p>
          <div class="row-wrap">
            <span class="badge badge-muted">Laba sekarang: ${singleCurrentProfit === null ? 'HPP belum tersimpan' : formatRupiah(singleCurrentProfit)}/hari</span>
            <span class="badge badge-cobalt">Skenario: ${formatRupiah(singleScenarioProfit)}/hari</span>
            <button type="button" class="btn btn-primary btn-sm" data-action="sim-apply-price" ${singleCanApply ? '' : 'disabled'}>Terapkan harga ini</button>
          </div>
        </section>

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
                  <td>${formatSimulationVolume(realistic.volDay)} porsi</td>
                  <td>${formatRupiah(realistic.dailyRevenue)}</td>
                  <td>${formatRupiah((simUnitHpp + varCostUnit) * realistic.volDay)}</td>
                  <td>${formatRupiah(fixedDaily)}</td>
                  <td><strong class="${realistic.dailyRevenue - (simUnitHpp + varCostUnit) * realistic.volDay - fixedDaily >= 0 ? 'text-ok' : 'text-err'}">${formatRupiah(realistic.dailyRevenue - (simUnitHpp + varCostUnit) * realistic.volDay - fixedDaily)}</strong></td>
                </tr>
                <tr>
                  <td><strong>Mingguan (7 hari)</strong></td>
                  <td>${formatSimulationVolume(realistic.volDay * 7)} porsi</td>
                  <td>${formatRupiah(realistic.weeklyRevenue)}</td>
                  <td>${formatRupiah((simUnitHpp + varCostUnit) * realistic.volDay * 7)}</td>
                  <td>${formatRupiah(fixedDaily * 7)}</td>
                  <td><strong class="${realistic.weeklyRevenue - (simUnitHpp + varCostUnit) * realistic.volDay * 7 - fixedDaily * 7 >= 0 ? 'text-ok' : 'text-err'}">${formatRupiah(realistic.weeklyRevenue - (simUnitHpp + varCostUnit) * realistic.volDay * 7 - fixedDaily * 7)}</strong></td>
                </tr>
                <tr class="is-selected-row">
                  <td><strong>Bulanan (30 hari)</strong></td>
                  <td>${formatSimulationVolume(realistic.volDay * 30)} porsi</td>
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
                  <div class="row-between"><span class="text-muted">Target/hari</span><strong>${formatSimulationVolume(sc.volDay)} porsi</strong></div>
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

      </div>
    </div>
  `;

  const storeScenarioMarkup = `
    <section class="paper-panel stack-md">
      <div class="row-between">
        <div>
          <h2 style="font-size:1.08rem;">Skenario seluruh toko</h2>
          <p class="text-muted" style="font-size:0.82rem;">Pilih menu dan ubah harga dengan persentase yang sama. Penjualan dianggap tetap.</p>
        </div>
        <span class="badge ${storeVerdict.status === 'safe' ? 'badge-ok' : storeVerdict.status === 'loss' ? 'badge-err' : 'badge-warn'}">${storeVerdict.title}</span>
      </div>
      <div class="field" style="max-width:320px;">
        <label class="field-label" for="sim-price-percent">Perubahan harga terpilih (%)</label>
        <input id="sim-price-percent" type="number" step="1" min="-90" max="200" class="input" value="${escapeHtml(simulationDraft.priceChangePercent)}" data-action="sim-input" data-field="priceChangePercent" />
      </div>
      <p class="text-muted" style="font-size:0.84rem;">${escapeHtml(storeVerdict.message)}</p>
      <div class="kpi-grid-3">
        <div class="kpi-card"><span class="text-muted">Laba kotor toko saat ini / hari</span><strong class="kpi-value">${formatRupiah(storeCurrentProfit)}</strong></div>
        <div class="kpi-card is-mint"><span class="text-muted">Laba kotor skenario / hari</span><strong class="kpi-value">${formatRupiah(storeScenarioProfit)}</strong></div>
        <div class="kpi-card ${storeScenarioMonthlyNet >= 0 ? 'is-yellow' : 'is-red'}"><span class="text-muted">Sisa setelah biaya tercatat / bulan</span><strong class="kpi-value">${formatRupiah(storeScenarioMonthlyNet)}</strong></div>
      </div>
      <div class="notice-banner is-warn">
        <span>Asumsi: volume 30 hari tetap dan persentase harga yang sama untuk menu terpilih. Sisa bulanan belum mengurangi biaya variabel di luar HPP/biaya yang tercatat.</span>
      </div>
      <div class="data-table-wrap">
        <table class="data-table">
          <thead><tr><th>Pilih</th><th>Menu</th><th>Terjual / hari</th><th>Harga sekarang</th><th>Harga skenario</th><th>Laba kotor / hari</th></tr></thead>
          <tbody>
            ${storeScenarioRows.map((row) => `
              <tr>
                <td><input type="checkbox" data-action="sim-product-toggle" data-product-id="${escapeHtml(row.product.id)}" ${row.hpp !== null && selectedIds.has(row.product.id) ? 'checked' : ''} ${row.hpp === null ? 'disabled' : ''} aria-label="Pilih ${escapeHtml(row.product.nama)}" /></td>
                <td><strong>${escapeHtml(row.product.nama)}</strong>${row.hpp === null ? '<div class="text-err" style="font-size:0.76rem;">HPP belum diisi</div>' : ''}</td>
                <td>${row.volume > 0 ? `${formatSimulationVolume(row.volume)} porsi` : 'Belum ada data'}</td>
                <td>${formatRupiah(row.price)}</td>
                <td>${row.hpp === null ? '—' : formatRupiah(row.proposedPrice)}</td>
                <td>${row.hpp === null || row.volume <= 0 ? '—' : formatRupiah(row.proposedGross)}</td>
              </tr>
            `).join('')}
          </tbody>
        </table>
      </div>
      <div class="row-between">
        <span class="text-muted" style="font-size:0.82rem;">${selectedForApply} menu siap diterapkan. Harga dibulatkan ke Rp500 terdekat.</span>
        <button type="button" class="btn btn-primary" data-action="sim-apply-price" ${selectedForApply ? '' : 'disabled'}>Terapkan harga terpilih</button>
      </div>
    </section>
  `;

  const summaryMarkup = `
    <section class="paper-panel stack-md">
      <div class="row-between">
        <div>
          <h2 style="font-size:1.08rem;">Ringkasan semua menu</h2>
          <p class="text-muted" style="font-size:0.82rem;">Perbandingan penjualan dan margin berdasarkan transaksi selesai &amp; lunas 30 hari.</p>
        </div>
        <span class="badge badge-cobalt">${summaryData.length} menu dengan HPP &amp; data</span>
      </div>
      <div class="kpi-grid-3">
        <div class="kpi-card"><span class="text-muted">Median penjualan / hari</span><strong class="kpi-value">${formatSimulationVolume(medianVolume)} porsi</strong></div>
        <div class="kpi-card is-yellow"><span class="text-muted">Omzet tercatat / hari</span><strong class="kpi-value">${formatRupiah(totalDailyRevenue)}</strong></div>
        <div class="kpi-card is-mint"><span class="text-muted">Margin kotor rata-rata berbobot</span><strong class="kpi-value">${averageMarginPct.toFixed(1).replace('.', ',')}%</strong></div>
      </div>
      <div class="data-table-wrap">
        <table class="data-table">
          <thead><tr><th>Menu</th><th>Terjual / hari</th><th>Harga</th><th>HPP</th><th>Margin</th><th>Laba kotor / hari</th><th>Indikator relatif</th></tr></thead>
          <tbody>
            ${summaryRows.map((row) => {
              const status = row.hpp === null
                ? 'HPP belum diisi'
                : row.volume <= 0
                  ? 'Belum ada data penjualan'
                  : row.margin <= 0
                    ? 'Rugi per porsi'
                    : row.volume >= medianVolume && row.marginPct >= averageMarginPct
                      ? 'Volume & margin di atas median/rata-rata'
                      : row.volume >= medianVolume
                        ? 'Volume di atas median'
                        : row.marginPct < averageMarginPct
                          ? 'Margin di bawah rata-rata'
                          : 'Margin di atas rata-rata';
              return `
                <tr>
                  <td><strong>${escapeHtml(row.product.nama)}</strong></td>
                  <td>${row.volume > 0 ? `${formatSimulationVolume(row.volume)} porsi` : '—'}</td>
                  <td>${formatRupiah(row.price)}</td>
                  <td>${row.hpp === null ? '—' : formatRupiah(row.hpp)}</td>
                  <td>${row.marginPct === null ? '—' : `${row.marginPct.toFixed(1).replace('.', ',')}%`}</td>
                  <td>${row.hpp === null || row.volume <= 0 ? '—' : formatRupiah(row.margin * row.volume)}</td>
                  <td>${status}</td>
                </tr>
              `;
            }).join('')}
          </tbody>
        </table>
      </div>
      <p class="text-soft" style="font-size:0.78rem;">Label “di atas/bawah” hanya pembanding antar menu toko, bukan jaminan laris atau layak. Menu tanpa data atau HPP perlu dicek manual.</p>
    </section>
  `;

  const trackingMarkup = `
    <section class="paper-panel stack-sm">
      <div class="row-between">
        <div>
          <h2 style="font-size:1.04rem;">Skenario acuan &amp; peringatan opsional</h2>
          <p class="text-muted" style="font-size:0.82rem;">Simpan proyeksi simulasi ini sebagai pembanding hasil nyata. Tidak mengubah harga/menu sampai diterapkan secara terpisah.</p>
        </div>
        <span class="badge ${activeScenario ? 'badge-ok' : 'badge-muted'}">${activeScenario ? 'Acuan tersimpan' : 'Belum ada acuan'}</span>
      </div>
      ${activeScenario ? `
        <div class="paper-well stack-sm">
          <div class="row-between"><strong>${escapeHtml(activeScenario.nama)}</strong><span class="text-soft">${escapeHtml(formatDateTimeId(activeScenario.created_at))}</span></div>
          <span class="text-muted" style="font-size:0.82rem;">Target laba kotor: ${formatRupiah(activeScenario.baseline?.expected_daily_gross_profit || 0)}/hari</span>
        </div>
      ` : '<p class="text-muted" style="font-size:0.84rem;">Belum ada skenario acuan aktif. Simpan skenario setelah memastikan asumsi dan HPP benar.</p>'}
      ${tracking.scenarios.length > 1 ? `
        <details>
          <summary class="text-muted" style="cursor:pointer;font-size:0.82rem;">Lihat versi skenario sebelumnya (${tracking.scenarios.length - 1})</summary>
          <div class="stack-sm" style="margin-top:8px;">
            ${tracking.scenarios.filter((scenario) => !scenario.aktif).slice(0, 5).map((scenario) => `
              <div class="row-between text-muted" style="font-size:0.8rem;">
                <span>${escapeHtml(scenario.nama)}</span>
                <span>${escapeHtml(formatDateTimeId(scenario.created_at))} · target ${formatRupiah(scenario.baseline?.expected_daily_gross_profit || 0)}/hari</span>
              </div>
            `).join('')}
          </div>
        </details>
      ` : ''}
      <div class="row-wrap">
        <input type="text" maxlength="100" class="input" style="flex:1;min-width:220px;" placeholder="Nama skenario (opsional)" value="${escapeHtml(simulationDraft.scenarioNameDraft)}" data-action="sim-scenario-name" />
        <button type="button" class="btn btn-primary" data-action="sim-save-baseline">Simpan skenario saat ini sebagai acuan</button>
      </div>
      <hr style="border:none;border-top:1px solid var(--sand-line);width:100%;" />
      <label class="row-wrap" style="font-size:0.88rem;font-weight:700;">
        <input type="checkbox" data-action="sim-alert-enabled" ${simulationDraft.alertEnabledDraft ? 'checked' : ''} />
        Aktifkan peringatan jika hasil nyata menyimpang
      </label>
      <div class="row-wrap">
        <label class="field-label" for="sim-alert-threshold">Ambang penyimpangan</label>
        <input id="sim-alert-threshold" type="number" min="5" max="90" step="1" class="input" style="width:110px;" value="${escapeHtml(simulationDraft.alertThresholdDraft)}" data-action="sim-alert-threshold" />
        <span class="text-muted" style="font-size:0.82rem;">% di bawah target laba kotor harian</span>
        <button type="button" class="btn btn-sm btn-outline" data-action="sim-save-alert-settings" ${simulationDraft.alertEnabledDraft && !activeScenario ? 'disabled' : ''}>Simpan pengaturan peringatan</button>
      </div>
      <p class="text-soft" style="font-size:0.78rem;">Peringatan mulai dievaluasi setelah tersedia 7 hari penuh sejak acuan disimpan. Notifikasi masuk ke aplikasi; push ke perangkat memerlukan izin notifikasi dan token FCM aktif. Pilihan ini opsional.</p>
    </section>
  `;

  const body = `
    <div class="merchant-page-opener reveal-card">
      <div class="row-wrap" style="gap:14px;">
        <div class="cartoon-mini-svg" style="width:74px;height:56px;">${SECTION_ART.simulationTarget}</div>
        <div>
          <strong style="font-size:1.05rem;color:var(--ink);">Kalkulator Ekonomi &amp; Titik Impas</strong>
          <div class="text-muted" style="font-size:0.82rem;">Uji keputusan harga satu menu atau seluruh toko, dengan data penjualan dan HPP yang tercatat.</div>
        </div>
      </div>
      <div class="row-wrap" style="gap:6px;">
        <span class="badge badge-warn">3 Skenario</span>
        <span class="badge badge-ok">BEP Otomatis</span>
        <button type="button" class="btn btn-sm btn-outline" data-action="sim-help" aria-haspopup="dialog">Panduan istilah</button>
      </div>
    </div>

    ${renderDailyBepProgress(todayReport.labaKotor, rep.totalMonthlyExpenses)}
    <div class="notice-banner is-warn" style="border-style:dashed;">
      <div><strong>Estimasi berbasis asumsi.</strong><span> Volume masa depan tidak diprediksi. Periksa input HPP, biaya, dan target sebelum menerapkan harga.</span></div>
    </div>

    <section class="paper-panel stack-sm">
      <div class="row-between">
        <strong>Cakupan simulasi</strong>
        <div class="row-wrap">
          <button type="button" class="chip ${simulationDraft.scope === 'single' ? 'is-active' : ''}" data-action="sim-scope" data-scope="single">Satu menu</button>
          <button type="button" class="chip ${simulationDraft.scope === 'store' ? 'is-active' : ''}" data-action="sim-scope" data-scope="store">Seluruh toko</button>
          <button type="button" class="chip ${simulationDraft.tab === 'summary' ? 'is-active' : ''}" data-action="sim-tab" data-tab="summary">Ringkasan menu</button>
          <button type="button" class="chip ${simulationDraft.tab === 'scenario' ? 'is-active' : ''}" data-action="sim-tab" data-tab="scenario">Skenario</button>
        </div>
      </div>
      <span class="text-soft" style="font-size:0.78rem;">Semua toko memakai transaksi selesai &amp; lunas. Kesimpulan bersifat indikatif, bukan ramalan permintaan.</span>
    </section>

    ${simulationDraft.tab === 'summary' ? summaryMarkup : simulationDraft.scope === 'store' ? storeScenarioMarkup : singleScenarioMarkup}
    ${trackingMarkup}
  `;

  return renderMerchantShell('/owner/simulation', 'Simulasi bisnis', body);
}
