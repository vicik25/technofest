/**
 * pages/venuePage.js — Foodcourt / Pujasera Discovery Page (/venue/:slug)
 */

import { ICONS } from '../icons.js';
import { CARTOON_SCENES } from '../foodArt.js';
import { fetchVenueDetail } from '../services/apiAdapter.js';
import { renderCollectibleStoreCard } from '../components/cards.js';
import { renderEmptyState } from '../components/feedback.js';
import { renderPublicShell } from '../components/shell.js';
import { escapeHtml, getTodayHoursLabel, resolveMediaUrl } from '../utils.js';

export function renderVenuePage(slug, activeCat = 'all') {
  const detail = fetchVenueDetail(slug);
  if (!detail) {
    return renderPublicShell(
      `/venue/${slug}`,
      `<div class="container page-section">${renderEmptyState({
        title: 'Foodcourt tidak ditemukan',
        description: 'Lokasi pujasera yang kamu cari belum tersedia atau sudah berubah.',
        ctaLabel: 'Kembali ke Marketplace',
        ctaHref: '#/kedai',
      })}</div>`
    );
  }

  const { venue, stores } = detail;
  const filteredStores = activeCat === 'all' ? stores : stores.filter((s) => s.kategori === activeCat);
  const bannerUrl = resolveMediaUrl(venue.foto_url);
  const gridModifier = filteredStores.length === 2 ? 'is-two-cols' : filteredStores.length === 1 ? 'is-one-col' : '';

  const html = `
    <section class="page-hero-red">
      <div class="container">
        <div class="page-hero-grid">
          <div class="stack-sm">
            <div class="row-wrap" style="gap:10px;">
              <a href="#/kedai" style="font-size:0.84rem;font-weight:700;color:var(--butter);text-decoration:underline;">&larr; Kembali ke Jelajah</a>
              <span class="badge badge-warn">KAWASAN FOODCOURT</span>
            </div>
            <h1 class="font-display" style="font-size:clamp(1.65rem,3.4vw,2.3rem);color:var(--on-hero-text);line-height:1.12;">
              ${escapeHtml(venue.nama)}
            </h1>
            <p style="font-size:0.92rem;color:var(--on-hero-sub);max-width:50ch;">
              ${escapeHtml(venue.alamat)} &bull; Buka ${escapeHtml(getTodayHoursLabel(venue.jam_buka))} &bull; ${stores.length} kedai.
            </p>
            <div class="row-wrap" style="padding-top:6px;">
              <a href="${escapeHtml(venue.maps_url)}" target="_blank" rel="noopener noreferrer" class="btn btn-yellow">
                ${ICONS.mapPin} <span>Petunjuk Arah (Maps)</span>
              </a>
            </div>
          </div>

          <div class="page-hero-art-box">
            ${
              bannerUrl
                ? `<img src="${escapeHtml(bannerUrl)}" alt="${escapeHtml(venue.nama)}" style="width:100%;max-height:168px;object-fit:cover;border-radius:var(--radius-md);border:2px solid var(--ink);" />`
                : CARTOON_SCENES.foodcourtPlaza
            }
          </div>
        </div>
      </div>
    </section>

    <div class="container page-section stack-lg">
      <div class="notice-banner is-cobalt" style="padding:12px 16px;">
        <span>Pujasera bersama: pesanan dine-in dipanggil atas nama pemesan tanpa nomor meja per kedai.</span>
      </div>

      <section class="stack-lg">
        <div class="chip-row">
          <button type="button" class="chip ${activeCat === 'all' ? 'is-active' : ''}" data-action="venue-cat" data-cat="all">Semua (${stores.length})</button>
          <button type="button" class="chip ${activeCat === 'makanan_berat' ? 'is-active' : ''}" data-action="venue-cat" data-cat="makanan_berat">Makanan berat</button>
          <button type="button" class="chip ${activeCat === 'kopi_minuman' ? 'is-active' : ''}" data-action="venue-cat" data-cat="kopi_minuman">Kopi &amp; minuman</button>
          <button type="button" class="chip ${activeCat === 'jajanan_kue' ? 'is-active' : ''}" data-action="venue-cat" data-cat="jajanan_kue">Jajanan &amp; kue</button>
        </div>

        ${
          filteredStores.length > 0
            ? `<div class="collectible-grid ${gridModifier}">${filteredStores.map((s) => renderCollectibleStoreCard({ ...s, venue })).join('')}</div>`
            : renderEmptyState({
                title: 'Belum ada kedai di kategori ini',
                description: 'Coba pilih kategori lain di foodcourt ini.',
                ctaLabel: 'Tampilkan Semua Kedai',
                ctaAction: 'venue-cat-reset',
                artHtml: CARTOON_SCENES.foodcourtPlaza,
              })
        }
      </section>
    </div>
  `;

  return renderPublicShell(`/venue/${slug}`, html);
}
