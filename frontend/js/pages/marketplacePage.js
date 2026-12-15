/**
 * pages/marketplacePage.js — Customer Culinary Discovery (/kedai)
 */

import { ICONS } from '../icons.js';
import { CARTOON_SCENES, SECTION_ART } from '../foodArt.js';
import { getState } from '../state.js';
import { fetchMarketplaceStores, fetchVenues } from '../services/apiAdapter.js';
import { renderCollectibleStoreCard, renderVenueCard } from '../components/cards.js';
import { renderEmptyState } from '../components/feedback.js';
import { renderPublicShell } from '../components/shell.js';
import { escapeHtml } from '../utils.js';

export function renderMarketplacePage() {
  const state = getState();
  const f = state.marketplaceFilter;
  const venues = fetchVenues();
  const { stores, total, page, totalPages } = fetchMarketplaceStores(f);

  const gridModifier = stores.length === 2 ? 'is-two-cols' : stores.length === 1 ? 'is-one-col' : '';

  const venueSection =
    venues.length > 0 && f.page === 1 && !f.search && f.kategori === 'all' && !f.openOnly
      ? `
        <section class="mp-foodcourt-band" aria-label="Kawasan Foodcourt dan Pujasera">
          <div class="container stack-md">
            <div class="manga-chapter-head reveal-slide-l">
              <div class="row-wrap" style="gap:12px;align-items:center;">
                <div class="section-art-emblem" style="padding:4px 8px;">
                  <div style="width:52px;">${CARTOON_SCENES.foodcourtPlaza}</div>
                </div>
                <div>
                  <div class="manga-chapter-kicker">
                    <span class="manga-chapter-num">01</span>
                    <span style="color:var(--ink);">Kawasan Pujasera</span>
                  </div>
                  <h2 class="font-display" style="font-size:var(--text-section);color:var(--ink);">Foodcourt &amp; Pujasera</h2>
                </div>
              </div>
              <span class="badge badge-muted">Dine-in Area Bersama</span>
            </div>
            <div class="foodcourt-grid">
              ${venues.map((v) => renderVenueCard(v)).join('')}
            </div>
          </div>
        </section>
      `
      : '';

  const html = `
    <section class="page-hero-red">
      <div class="container">
        <div class="page-hero-grid">
          <div class="stack-sm">
            <span class="badge badge-warn" style="align-self:flex-start;">KULINER LOKAL</span>
            <h1 class="font-display" style="font-size:clamp(1.65rem,3.4vw,2.35rem);color:var(--on-hero-text);line-height:1.1;">
              Jelajahi Kedai &amp; Foodcourt
            </h1>
            <p style="font-size:0.9rem;color:var(--on-hero-sub);max-width:42ch;">
              Warung, kopi, jajanan, &amp; pujasera — pesan langsung tanpa login.
            </p>
            <div class="row-wrap" style="padding-top:4px;gap:10px;">
              <label for="mp-sort" class="sr-only">Urutkan</label>
              <select id="mp-sort" class="select" style="width:auto;min-width:168px;" data-action="mp-sort">
                <option value="rating" ${f.sortBy === 'rating' ? 'selected' : ''}>Rating tertinggi</option>
                <option value="newest" ${f.sortBy === 'newest' ? 'selected' : ''}>Terbaru</option>
                <option value="az" ${f.sortBy === 'az' ? 'selected' : ''}>Nama A–Z</option>
              </select>
              <span class="mono-code" style="font-size:0.78rem;color:var(--on-hero-sub);opacity:0.92;">
                ${total} kedai &bull; ${venues.length} pujasera
              </span>
            </div>
          </div>

          <div class="page-hero-art-box scroll-parallax-2d" data-parallax-2d>
            ${CARTOON_SCENES.foodCart}
          </div>
        </div>
      </div>
    </section>

    <div class="container" style="padding-block:26px 32px;">
      <section class="paper-panel stack-md" style="padding:18px 20px;">
        <div class="search-bar-wrap">
          ${ICONS.search}
          <input
            type="search"
            id="mp-search"
            class="input search-bar-input"
            placeholder="Cari nama kedai, area, foodcourt, atau menu..."
            value="${escapeHtml(f.search)}"
            data-action="mp-search"
          />
        </div>

        <div class="row-between" style="gap:10px;">
          <div class="chip-row" role="group" aria-label="Filter kategori kuliner">
            <button type="button" class="chip ${f.kategori === 'all' ? 'is-active' : ''}" data-action="mp-cat" data-cat="all">Semua</button>
            <button type="button" class="chip ${f.kategori === 'makanan_berat' ? 'is-active' : ''}" data-action="mp-cat" data-cat="makanan_berat">Makanan berat</button>
            <button type="button" class="chip ${f.kategori === 'kopi_minuman' ? 'is-active' : ''}" data-action="mp-cat" data-cat="kopi_minuman">Kopi &amp; minuman</button>
            <button type="button" class="chip ${f.kategori === 'jajanan_kue' ? 'is-active' : ''}" data-action="mp-cat" data-cat="jajanan_kue">Jajanan &amp; kue</button>
            <button type="button" class="chip ${f.openOnly ? 'is-active' : ''}" data-action="mp-open-toggle">Buka sekarang</button>
          </div>
        </div>
      </section>
    </div>

    ${venueSection}

    <div class="container page-section mp-kedai-section">
      <section class="stack-lg">
        <div class="manga-chapter-head reveal-slide-l">
          <div class="row-wrap" style="gap:12px;align-items:center;">
            <div class="section-art-emblem reveal-wiggle">${SECTION_ART.trophyStars}</div>
            <div>
              <div class="manga-chapter-kicker">
                <span class="manga-chapter-num">${venueSection ? '02' : '01'}</span>
                <span>Direktori Kedai</span>
              </div>
              <h2 class="font-display" style="font-size:var(--text-section);">Daftar Kedai Kuliner</h2>
            </div>
          </div>
          <span class="mono-code text-soft" style="font-size:0.78rem;">${total} kedai &bull; Hal. ${page}/${totalPages}</span>
        </div>

        ${
          stores.length > 0
            ? `<div class="collectible-grid ${gridModifier}">${stores.map((s) => renderCollectibleStoreCard(s)).join('')}</div>`
            : renderEmptyState({
                title: 'Kedai tidak ditemukan',
                description: 'Ubah kata kunci atau reset filter untuk melihat semua kedai.',
                ctaLabel: 'Reset Filter',
                ctaAction: 'mp-reset',
                artHtml: CARTOON_SCENES.foodCart,
              })
        }

        ${
          totalPages > 1
            ? `
              <div class="pagination-row">
                <span class="text-muted" style="font-size:0.875rem;">Menampilkan ${stores.length} dari ${total} kedai Public</span>
                <div class="row-wrap">
                  <button type="button" class="btn btn-sm btn-outline" ${page <= 1 ? 'disabled' : ''} data-action="mp-page" data-page="${page - 1}">&lsaquo; Sebelumnya</button>
                  ${Array.from({ length: totalPages }, (_, idx) => idx + 1)
                    .map(
                      (p) =>
                        `<button type="button" class="btn btn-sm ${p === page ? 'btn-yellow' : 'btn-outline'}" data-action="mp-page" data-page="${p}">${p}</button>`
                    )
                    .join('')}
                  <button type="button" class="btn btn-sm btn-outline" ${page >= totalPages ? 'disabled' : ''} data-action="mp-page" data-page="${page + 1}">Berikutnya &rsaquo;</button>
                </div>
              </div>
            `
            : ''
        }
      </section>
    </div>
  `;

  return renderPublicShell('/kedai', html);
}
