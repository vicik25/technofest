import assert from 'node:assert/strict';
import {
  applySimulationPriceChanges,
  demoQuickLogin,
  fetchOwnerProducts,
  getCurrentProfile,
  getSimulationTracking,
  saveSimulationScenario,
  setSimulationAlertSettings,
} from '../../../frontend/js/services/apiAdapter.js';
import { getState } from '../../../frontend/js/state.js';
import { buildReportCsv, renderOwnerReports } from '../../../frontend/js/pages/merchantReportsPage.js';
import { renderOwnerSimulation } from '../../../frontend/js/pages/simulationPage.js';

await demoQuickLogin('owner');
const store = getCurrentProfile()?.store;
assert.ok(store, 'the demo owner should have a store');
const product = fetchOwnerProducts(store.id).find((item) => item.aktif);
assert.ok(product, 'the demo store should have an active product');

const scenario = await saveSimulationScenario(store.id, {
  name: 'Skenario uji',
  scope: 'single',
  baseline: {
    expected_daily_gross_profit: 100000,
    expected_daily_revenue: 150000,
    expected_daily_volume: 10,
    products: [{ product_id: product.id, volume_per_day: 10 }],
  },
});
await setSimulationAlertSettings(store.id, { enabled: true, thresholdPct: 20 });

const priceHistory = await applySimulationPriceChanges(
  store.id,
  [{ productId: product.id, newPrice: Number(product.harga) + 500, newHpp: Number(product.hpp) || 0 }],
  scenario.id
);
assert.equal(priceHistory.length, 1, 'price changes should be recorded');
assert.equal(priceHistory[0].estimated_daily_gross_delta, 5000, 'impact uses the baseline daily volume');

scenario.created_at = new Date(Date.now() - 9 * 24 * 60 * 60 * 1000).toISOString();
scenario.baseline.expected_daily_gross_profit = 1_000_000_000_000;
const firstTracking = getSimulationTracking(store.id);
assert.equal(firstTracking.alerts.length, 1, 'a below-baseline result should create one demo alert');
assert.equal(getSimulationTracking(store.id).alerts.length, 1, 'the demo alert should be deduplicated per day');
assert.ok(
  getState().db.notifications.some((notification) => notification.judul === 'Hasil usaha di bawah skenario'),
  'an alert should create an in-app notification for the owner'
);
assert.ok(renderOwnerSimulation().includes('sim-save-baseline'), 'the simulation UI should expose baseline controls');
assert.ok(renderOwnerReports().includes('export-owner-report'), 'the report UI should expose CSV export');

const report = {
  omzet: 1,
  hpp: 2,
  labaKotor: -1,
  biayaOps: 3,
  estLabaBersih: -4,
  dailySeries: [{ date: '2026-01-30', online: 1, pos: 0 }],
  dailySeriesAll: Array.from({ length: 30 }, (_, index) => ({
    date: `2026-01-${String(index + 1).padStart(2, '0')}`,
    online: index,
    pos: 0,
  })),
  topProducts: [{ nama: '=2+2', qty: 1, omzet: 1, marginPct: 0 }],
  expenses: [],
};
const csv = buildReportCsv(report, { period: '30d', source: 'all' }, firstTracking);
assert.ok(csv.startsWith('\uFEFF'), 'CSV should have a UTF-8 BOM for Excel');
assert.ok(csv.includes('2026-01-30'), 'CSV should include the full daily series, not just chart days');
assert.ok(csv.includes('"\'=2+2"'), 'CSV should neutralize spreadsheet formulas in text fields');
console.log('OK   demo simulation tracking and Excel CSV');
