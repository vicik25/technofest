/**
 * components/charts.js — Pure-SVG Data Visualizations (Tomato Red, Butter Yellow, Ink Brown).
 */

import { escapeHtml, formatRupiah, formatShortRupiah } from '../utils.js';

export function renderDailyBepProgress(todayGrossProfit, monthlyFixedCosts) {
  const target = Math.max(0, Number(monthlyFixedCosts) || 0) / 30;
  if (target <= 0) {
    return `
      <section class="paper-panel stack-sm">
        <strong>Progres titik impas hari ini</strong>
        <p class="text-muted" style="font-size:0.84rem;">Isi biaya operasional bulan ini agar target BEP harian toko dapat dihitung.</p>
      </section>
    `;
  }

  const grossProfit = Number(todayGrossProfit) || 0;
  const progress = Math.max(0, Math.min(100, (grossProfit / target) * 100));
  const reached = grossProfit >= target;
  return `
    <section class="paper-panel stack-sm">
      <div class="row-between">
        <strong>Progres titik impas hari ini</strong>
        <span class="badge ${reached ? 'badge-ok' : 'badge-warn'}">${Math.round(progress)}%</span>
      </div>
      <div role="progressbar" aria-label="Progres laba kotor menuju BEP harian" aria-valuemin="0" aria-valuemax="100" aria-valuenow="${Math.round(progress)}" style="height:14px;overflow:hidden;border:1.5px solid var(--border-ink);border-radius:999px;background:var(--sand);">
        <div style="width:${progress}%;height:100%;background:${reached ? 'var(--ok-ink)' : 'var(--tomato)'};transition:width 0.2s ease;"></div>
      </div>
      <span class="text-muted" style="font-size:0.84rem;">Laba kotor hari ini ${formatRupiah(grossProfit)} dari ${formatRupiah(target)} target BEP harian.</span>
    </section>
  `;
}

export function renderOnlineVsPosChart(series, { stacked = false } = {}) {
  if (!series || series.length === 0) {
    return `<p class="text-muted" style="font-size:0.875rem;">Belum ada transaksi selesai dan lunas pada periode ini.</p>`;
  }

  const W = 540;
  const H = 220;
  const padL = 56;
  const padR = 16;
  const padT = 18;
  const padB = 34;
  const plotW = W - padL - padR;
  const plotH = H - padT - padB;

  const maxVal = Math.max(
    10000,
    ...series.map((d) => (stacked ? d.online + d.pos : Math.max(d.online, d.pos)))
  );
  const colW = plotW / series.length;
  const midY = padT + plotH * 0.5;
  const topY = padT;

  const bars = series
    .map((d, i) => {
      const cx = padL + i * colW + colW / 2;
      if (stacked) {
        const totalH = ((d.online + d.pos) / maxVal) * plotH;
        const posH = (d.pos / maxVal) * plotH;
        const onH = Math.max(0, totalH - posH);
        const bw = Math.min(34, colW * 0.56);
        const yPos = padT + plotH - posH;
        const yOn = yPos - onH;
        return `
          <g>
            <title>${escapeHtml(d.label)}: Online ${formatRupiah(d.online)}, Kasir ${formatRupiah(d.pos)}</title>
            <rect class="chart-bar-anim" style="animation-delay:${(i * 0.04).toFixed(2)}s;" x="${cx - bw / 2}" y="${yPos}" width="${bw}" height="${Math.max(0, posH)}" rx="3" fill="var(--butter)" stroke="var(--border-ink)" stroke-width="1.5"/>
            <rect class="chart-bar-anim" style="animation-delay:${(i * 0.04 + 0.03).toFixed(2)}s;" x="${cx - bw / 2}" y="${yOn}" width="${bw}" height="${Math.max(0, onH)}" rx="3" fill="var(--tomato)" stroke="var(--border-ink)" stroke-width="1.5"/>
            <text x="${cx}" y="${H - 10}" text-anchor="middle" font-size="11" font-weight="700" fill="var(--ink)">${escapeHtml(d.label)}</text>
          </g>
        `;
      }

      const bw = Math.min(18, colW * 0.28);
      const onH = (d.online / maxVal) * plotH;
      const posH = (d.pos / maxVal) * plotH;
      return `
        <g>
          <title>${escapeHtml(d.label)}: Online ${formatRupiah(d.online)}, Kasir ${formatRupiah(d.pos)}</title>
          <rect class="chart-bar-anim" style="animation-delay:${(i * 0.04).toFixed(2)}s;" x="${cx - bw - 2}" y="${padT + plotH - onH}" width="${bw}" height="${Math.max(3, onH)}" rx="3" fill="var(--tomato)" stroke="var(--border-ink)" stroke-width="1.4"/>
          <rect class="chart-bar-anim" style="animation-delay:${(i * 0.04 + 0.03).toFixed(2)}s;" x="${cx + 2}" y="${padT + plotH - posH}" width="${bw}" height="${Math.max(3, posH)}" rx="3" fill="var(--butter)" stroke="var(--border-ink)" stroke-width="1.4"/>
          <text x="${cx}" y="${H - 10}" text-anchor="middle" font-size="11" font-weight="700" fill="var(--ink)">${escapeHtml(d.label)}</text>
        </g>
      `;
    })
    .join('');

  return `
    <div class="chart-box">
      <svg viewBox="0 0 ${W} ${H}" class="chart-svg" role="img" aria-label="Grafik penjualan Online dan Kasir">
        <line x1="${padL}" y1="${topY}" x2="${W - padR}" y2="${topY}" stroke="var(--sand-line)" stroke-width="1" stroke-dasharray="4 4"/>
        <text x="${padL - 8}" y="${topY + 4}" text-anchor="end" font-size="10" font-weight="700" fill="var(--ink-muted)">${escapeHtml(formatShortRupiah(maxVal))}</text>
        <line x1="${padL}" y1="${midY}" x2="${W - padR}" y2="${midY}" stroke="var(--sand-line)" stroke-width="1" stroke-dasharray="4 4"/>
        <text x="${padL - 8}" y="${midY + 4}" text-anchor="end" font-size="10" font-weight="700" fill="var(--ink-muted)">${escapeHtml(formatShortRupiah(Math.round(maxVal / 2)))}</text>
        <line x1="${padL}" y1="${padT + plotH}" x2="${W - padR}" y2="${padT + plotH}" stroke="var(--border-ink)" stroke-width="2"/>
        ${bars}
      </svg>
    </div>
  `;
}

export function renderHourlyChart(buckets) {
  const W = 420;
  const H = 190;
  const padL = 12;
  const padR = 12;
  const padT = 16;
  const padB = 30;
  const plotW = W - padL - padR;
  const plotH = H - padT - padB;
  const maxCount = Math.max(1, ...buckets.map((b) => b.count));
  const colW = plotW / buckets.length;

  const bars = buckets
    .map((b, i) => {
      const bw = Math.min(20, colW * 0.65);
      const x = padL + i * colW + (colW - bw) / 2;
      const bh = (b.count / maxCount) * plotH;
      const isPeak = b.count > 0 && b.count >= maxCount * 0.75;
      return `
        <g>
          <title>Jam ${b.hour}:00 — ${b.count} transaksi</title>
          <rect class="chart-bar-anim" style="animation-delay:${(i * 0.03).toFixed(2)}s;" x="${x}" y="${padT + plotH - bh}" width="${bw}" height="${Math.max(4, bh)}" rx="3" fill="${isPeak ? 'var(--tomato)' : 'var(--butter)'}" stroke="var(--border-ink)" stroke-width="1.4"/>
          <text x="${x + bw / 2}" y="${H - 8}" text-anchor="middle" font-size="10" font-weight="700" fill="var(--ink)">${b.hour}</text>
        </g>
      `;
    })
    .join('');

  return `
    <div class="chart-box">
      <svg viewBox="0 0 ${W} ${H}" class="chart-svg" role="img" aria-label="Grafik jam ramai transaksi">
        <line x1="${padL}" y1="${padT + plotH}" x2="${W - padR}" y2="${padT + plotH}" stroke="var(--border-ink)" stroke-width="2"/>
        ${bars}
      </svg>
    </div>
  `;
}

export function renderSensitivityChart(points) {
  const W = 500;
  const H = 195;
  const padL = 18;
  const padR = 18;
  const padT = 28;
  const padB = 34;
  const plotW = W - padL - padR;
  const plotH = H - padT - padB;
  const maxP = Math.max(10000, ...points.map((p) => Math.max(0, p.profit)));
  const colW = plotW / points.length;

  const bars = points
    .map((p, i) => {
      const bw = Math.min(44, colW * 0.54);
      const x = padL + i * colW + (colW - bw) / 2;
      const bh = Math.max(4, (Math.max(0, p.profit) / maxP) * plotH);
      const y = padT + plotH - bh;
      const fill = p.isSelected ? 'var(--tomato)' : 'var(--butter)';
      return `
        <g>
          <text x="${x + bw / 2}" y="${y - 6}" text-anchor="middle" font-size="11" font-weight="700" fill="var(--ink)">${escapeHtml(formatShortRupiah(p.profit))}</text>
          <rect class="chart-bar-anim" style="animation-delay:${(i * 0.05).toFixed(2)}s;" x="${x}" y="${y}" width="${bw}" height="${bh}" rx="4" fill="${fill}" stroke="var(--border-ink)" stroke-width="1.6"/>
          <text x="${x + bw / 2}" y="${H - 10}" text-anchor="middle" font-size="11" font-weight="${p.isSelected ? '800' : '600'}" fill="var(--ink)">${escapeHtml(formatShortRupiah(p.price))}</text>
        </g>
      `;
    })
    .join('');

  return `
    <div class="chart-box">
      <svg viewBox="0 0 ${W} ${H}" class="chart-svg" role="img" aria-label="Sensitivitas laba harian terhadap harga">
        <line x1="${padL}" y1="${padT + plotH}" x2="${W - padR}" y2="${padT + plotH}" stroke="var(--border-ink)" stroke-width="2"/>
        ${bars}
      </svg>
    </div>
  `;
}

export function renderScenarioComparisonChart(scenarios) {
  const W = 500;
  const H = 190;
  const padL = 24;
  const padR = 24;
  const padT = 26;
  const padB = 34;
  const plotW = W - padL - padR;
  const plotH = H - padT - padB;
  const maxVal = Math.max(100000, ...scenarios.map((s) => Math.max(0, s.monthlyRevenue, s.monthlyNetProfit)));
  const colW = plotW / scenarios.length;

  const bars = scenarios
    .map((sc, i) => {
      const cx = padL + i * colW + colW / 2;
      const bw = 24;
      const revH = Math.max(4, (Math.max(0, sc.monthlyRevenue) / maxVal) * plotH);
      const profH = Math.max(4, (Math.max(0, sc.monthlyNetProfit) / maxVal) * plotH);
      return `
        <g>
          <title>${escapeHtml(sc.label)}: Omzet ${formatRupiah(sc.monthlyRevenue)}, Est. Laba Bersih ${formatRupiah(sc.monthlyNetProfit)}</title>
          <rect class="chart-bar-anim" x="${cx - bw - 3}" y="${padT + plotH - revH}" width="${bw}" height="${revH}" rx="3" fill="var(--butter)" stroke="var(--border-ink)" stroke-width="1.5"/>
          <rect class="chart-bar-anim" x="${cx + 3}" y="${padT + plotH - profH}" width="${bw}" height="${profH}" rx="3" fill="${sc.monthlyNetProfit >= 0 ? 'var(--tomato)' : 'var(--ink-soft)'}" stroke="var(--border-ink)" stroke-width="1.5"/>
          <text x="${cx}" y="${H - 10}" text-anchor="middle" font-size="11" font-weight="700" fill="var(--ink)">${escapeHtml(sc.label)}</text>
        </g>
      `;
    })
    .join('');

  return `
    <div class="chart-box">
      <svg viewBox="0 0 ${W} ${H}" class="chart-svg" role="img" aria-label="Perbandingan skenario bulanan">
        <line x1="${padL}" y1="${padT + plotH}" x2="${W - padR}" y2="${padT + plotH}" stroke="var(--border-ink)" stroke-width="2"/>
        ${bars}
      </svg>
    </div>
  `;
}
