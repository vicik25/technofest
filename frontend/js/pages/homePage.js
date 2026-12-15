/**
 * pages/homePage.js — Public Landing Page (/)
 * Preserves the signature Tomato Red 3-phone hero showcase, bold Ink/Cream typography,
 * natural red-to-cream category bridge, and high-contrast UMKM pillars section.
 */

import { ICONS } from '../icons.js';
import {
  CARTOON_SCENES,
  CUSTOMER_JOURNEY_ART,
  FOOD_ART,
  HERO_STACK_LAYERS,
  HERO_TAKEAWAY_BOX,
  MERCHANT_MINI_ART,
  SECTION_ART,
} from '../foodArt.js';
import { fetchFeaturedProducts, fetchMarketplaceStores, fetchVenues } from '../services/apiAdapter.js';
import {
  renderCollectibleStoreCard,
  renderFeaturedDishCard,
  renderVenueCard,
} from '../components/cards.js';
import { renderPublicShell } from '../components/shell.js';

export const heroStageState = {
  act: 0,
  mobilePhoneIdx: 1,
  paused: false,
};

export function renderHeroCenterPhoneContent(act = 0) {
  if (act === 1) {
    return {
      themeClass: 'theme-sky',
      label: 'PAKET LENGKAP',
      html: `
        <div class="combo-anim stack-sm" style="align-items:center;width:100%;">
          <div class="row-wrap" style="justify-content:center;gap:6px;">
            <div class="combo-left">${FOOD_ART.main}</div>
            <div class="combo-right">${FOOD_ART.drink}</div>
          </div>
          <div class="phone-inner-card">
            <strong style="font-size:0.78rem;">Pesan Sekaligus!</strong>
            <div class="text-muted" style="font-size:0.7rem;">Makanan berat + minuman segar dalam 1 antrean.</div>
          </div>
        </div>
      `,
    };
  }
  if (act === 2) {
    return {
      themeClass: 'theme-red',
      label: 'LOKASI & MEJA',
      html: `
        <div class="stack-sm" style="align-items:center;width:100%;">
          <div class="hero-radar-stage">
            <div class="radar-circle radar-ring-1"></div>
            <div class="radar-circle radar-ring-2"></div>
            <span class="radar-pin radar-pin-1" style="top:18px;left:18px;">Meja 4</span>
            <span class="radar-pin radar-pin-2" style="bottom:20px;right:14px;">Pujasera</span>
            <span class="radar-pin radar-pin-3" style="top:58px;left:54px;background:var(--ok-bg);color:var(--ok-ink);">Maps OK</span>
          </div>
          <div style="font-size:0.74rem;font-weight:700;">Cek Meja Kosong &amp; Lokasi Kedai</div>
        </div>
      `,
    };
  }
  if (act === 3) {
    return {
      themeClass: 'theme-cream',
      label: 'SIAP AMBIL',
      html: `
        <div class="box-anim stack-sm" style="align-items:center;width:100%;">
          ${HERO_TAKEAWAY_BOX}
          <div class="phone-inner-card" style="background:var(--butter);">
            <strong style="font-size:0.78rem;">#LK-0412 &bull; Siap Diambil!</strong>
            <div style="font-size:0.7rem;">Take away, Dine-in, &amp; Pre-order terjaga rapi.</div>
          </div>
        </div>
      `,
    };
  }

  return {
    themeClass: 'theme-red',
    label: 'CARA KERJA',
    html: `
      <div class="stack-anim stack-sm" style="align-items:center;width:100%;">
        <div class="hero-stack-stage">
          ${HERO_STACK_LAYERS.map((svg, idx) => `<div class="layer-${idx + 1}" style="line-height:0;">${svg}</div>`).join('')}
        </div>
        <div class="phone-inner-card" style="background:var(--cream-card);">
          <strong style="font-size:0.78rem;">Rakit Pesananmu!</strong>
          <div class="text-muted" style="font-size:0.7rem;">Pilih menu segar langsung dari dapur UMKM.</div>
        </div>
      </div>
    `,
  };
}

export function renderHomePage() {
  const { stores: topStores, total: totalStores } = fetchMarketplaceStores({ sortBy: 'rating', page: 1, pageSize: 6 });
  const venues = fetchVenues();
  const featuredDishes = fetchFeaturedProducts(4);
  const hasRatedStores = topStores.some((s) => Number(s.rating_count || 0) > 0);
  const storeGridModifier = topStores.length === 2 ? 'is-two-cols' : topStores.length === 1 ? 'is-one-col' : '';

  const centerScene = renderHeroCenterPhoneContent(heroStageState.act % 4);
  const featuredCards = topStores.map((s) => renderCollectibleStoreCard(s)).join('');
  const venueCards = venues.map((v) => renderVenueCard(v)).join('');
  const dishCards = featuredDishes.map((item, idx) => renderFeaturedDishCard(item, idx)).join('');

  const html = `
    <section class="hero-red-stage">
      <div class="container hero-stage-content">
        <div class="hero-red-grid">
          <div class="hero-red-copy">
            <span class="badge badge-warn" style="align-self:flex-start;">FIND &bull; DINE &bull; PIONEER</span>
            <h1 class="hero-red-title">
              Temukan <span class="hero-red-highlight">kuliner lokal</span> &amp; kelola kasir UMKM.
            </h1>
            <p class="hero-red-sub">
              Jelajahi kedai &amp; pujasera tanpa akun. Pesan langsung ke toko, lengkap dengan kasir POS, laporan laba, dan simulasi bisnis.
            </p>
            <div class="row-wrap">
              <a href="#/kedai" class="btn btn-lg btn-yellow">
                <span>Jelajahi Kedai</span> ${ICONS.arrowRight}
              </a>
              <a href="#/register?role=owner" class="btn btn-lg btn-hero-ghost">
                Daftarkan Toko
              </a>
            </div>
            <div class="mono-code" style="font-size:0.8rem;color:var(--on-hero-sub);">
              <span data-count-to="${totalStores}">${totalStores}</span> Kedai Terverifikasi &bull; <span data-count-to="${venues.length}">${venues.length}</span> Foodcourt &bull; Tanpa Kurir
            </div>
          </div>

          <div>
            <div class="video-tri-screens" aria-label="Animasi interaktif FINDINEER">
              <div class="phone-mockup theme-amber stage-phone-left ${heroStageState.mobilePhoneIdx === 0 ? 'is-mobile-active' : ''}">
                <div class="phone-notch"></div>
                <div class="phone-topbar">
                  <span>FINDINEER</span>
                  <span>#001</span>
                </div>
                <div class="phone-body">
                  <span class="phone-sticker stage-sticker-wobble">BUKA SEKARANG!</span>
                  <div class="stage-food-float">${FOOD_ART.main}</div>
                  <div class="phone-inner-card">
                    <strong style="font-size:0.8rem;">Ayam Geprek Pesisir</strong>
                    <div class="row-between" style="margin-top:4px;font-size:0.72rem;">
                      <span>★ 4,8</span>
                      <span class="badge badge-warn" style="padding:1px 6px;font-size:0.62rem;">PRE-ORDER</span>
                    </div>
                  </div>
                </div>
              </div>

              <div id="hero-center-phone" class="phone-mockup ${centerScene.themeClass} stage-phone-center ${heroStageState.mobilePhoneIdx === 1 ? 'is-mobile-active' : ''}">
                <div class="phone-notch"></div>
                <div class="phone-topbar">
                  <span id="hero-center-label">${centerScene.label}</span>
                  <span>LIVE</span>
                </div>
                <div id="hero-center-body" class="phone-body">
                  ${centerScene.html}
                </div>
              </div>

              <div class="phone-mockup theme-cream stage-phone-right ${heroStageState.mobilePhoneIdx === 2 ? 'is-mobile-active' : ''}">
                <div class="phone-notch"></div>
                <div class="phone-topbar">
                  <span>ALUR PESAN</span>
                  <span>3 STEP</span>
                </div>
                <div class="phone-body" style="justify-content:center;gap:8px;">
                  <div class="level-pill-row is-tomato">
                    <span>01. Pilih Kedai</span>
                    <span class="badge badge-warn" style="padding:1px 6px;font-size:0.62rem;">TANPA AKUN</span>
                  </div>
                  <div class="level-pill-row is-butter">
                    <span>02. Pilih Layanan</span>
                    <span style="font-size:0.7rem;">Dine-in ✓</span>
                  </div>
                  <div class="level-pill-row is-sand">
                    <span>03. QRIS / Tunai</span>
                    <span style="font-size:0.7rem;">Lunas ✓</span>
                  </div>
                  <div class="stage-food-float" style="transform:scale(0.82);margin-top:2px;">${FOOD_ART.snack}</div>
                </div>
              </div>
            </div>

            <div class="hero-stage-controls">
              ${['1. Rakit Menu', '2. Paket Hemat', '3. Radar Meja', '4. Siap Ambil']
                .map(
                  (lbl, i) => `
                <button type="button" class="stage-tab-pill ${(heroStageState.act % 4) === i ? 'is-active' : ''}" data-action="hero-act" data-act="${i}">
                  ${lbl}
                </button>
              `
                )
                .join('')}
              <button type="button" class="stage-tab-pill" data-action="hero-toggle-motion" id="hero-motion-btn">
                ${heroStageState.paused ? '▶ Putar' : '❚❚ Jeda'}
              </button>
            </div>
          </div>
        </div>
      </div>
    </section>

    <section class="section-band-cream is-hero-follow">
      <div class="container hero-bridge-wrap">
        <div class="hero-category-band">
          <div class="hero-band-label">
            <span>KATEGORI</span>
            ${ICONS.arrowRight}
          </div>
          <div class="hero-band-items">
            <button type="button" class="hero-band-link" data-action="landing-filter-cat" data-cat="makanan_berat">
              <span>Makanan Berat</span>
            </button>
            <button type="button" class="hero-band-link" data-action="landing-filter-cat" data-cat="kopi_minuman">
              <span>Kopi &amp; Minuman</span>
            </button>
            <button type="button" class="hero-band-link" data-action="landing-filter-cat" data-cat="jajanan_kue">
              <span>Jajanan &amp; Kue</span>
            </button>
            <a href="#/venue/${venues[0] ? encodeURIComponent(venues[0].slug) : 'foodcourt-pesisir-plaza'}" class="hero-band-link">
              <span>Foodcourt</span>
            </a>
          </div>
        </div>
      </div>

      <div class="container stack-lg">
        <div class="manga-chapter-head reveal-slide-l" style="--stagger:0;">
          <div class="row-wrap" style="gap:14px;align-items:center;">
            <div class="section-art-emblem reveal-wiggle" style="--stagger:1;">
              ${SECTION_ART.trophyStars}
            </div>
            <div>
              <div class="manga-chapter-kicker">
                <span class="manga-chapter-num">01</span>
                <span>${hasRatedStores ? 'Rating Tertinggi' : 'Kedai Terverifikasi'}</span>
              </div>
              <h2 class="font-display" style="font-size:var(--text-section);color:var(--ink);">
                ${hasRatedStores ? 'Kedai dengan rating tertinggi' : 'Kedai terdaftar di Findineer'}
              </h2>
              ${!hasRatedStores ? `<p style="font-size:0.86rem;color:var(--ink-soft);margin-top:2px;">Rating muncul dari ulasan pesanan selesai.</p>` : ''}
            </div>
          </div>
          <a href="#/kedai" class="btn btn-sm btn-primary">Lihat semua (${totalStores}) &rarr;</a>
        </div>

        <div class="collectible-grid ${storeGridModifier}">${featuredCards}</div>

        ${
          venues.length > 0
            ? `
              <div class="stack-md reveal-pop" style="--stagger:1;padding-top:20px;border-top:2px dashed var(--sand-line);">
                <div class="row-wrap" style="gap:12px;align-items:center;">
                  <div class="section-art-emblem" style="padding:4px 8px;">
                    <div style="width:54px;">${CARTOON_SCENES.foodcourtPlaza}</div>
                  </div>
                  <div>
                    <h3 class="font-display" style="font-size:1.2rem;color:var(--ink);">Foodcourt &amp; Pujasera</h3>
                    <p class="text-muted" style="font-size:0.86rem;">Pesan dine-in dalam satu area makan bersama.</p>
                  </div>
                </div>
                <div class="foodcourt-grid">${venueCards}</div>
              </div>
            `
            : ''
        }
      </div>
    </section>

    ${
      featuredDishes.length > 0
        ? `
          <section class="section-band-cream">
            <div class="container stack-lg">
              <div class="section-band-split">
                <div class="stack-md reveal-slide-l" style="--stagger:0;">
                  <div>
                    <div class="manga-chapter-kicker">
                      <span class="manga-chapter-num">02</span>
                      <span>Hidangan Pilihan</span>
                    </div>
                    <h2 class="font-display" style="font-size:var(--text-section);color:var(--ink);margin-top:6px;">Pilihan untuk dicoba</h2>
                    <p class="text-muted" style="font-size:0.9rem;margin-top:6px;max-width:46ch;">
                      Kurasi menu berstok dari berbagai kedai aktif.
                    </p>
                  </div>
                  <div class="row-wrap">
                    <a href="#/kedai" class="btn btn-primary">Cari menu lainnya &rarr;</a>
                    <div class="mono-code" style="font-size:0.8rem;font-weight:700;color:var(--ink);padding:8px 12px;background:var(--cream);border:1.75px solid var(--ink);border-radius:var(--radius-pill);">
                      <span data-count-to="${featuredDishes.length}">${featuredDishes.length}</span> Menu &middot; <span data-count-to="${totalStores}">${totalStores}</span> Kedai
                    </div>
                  </div>
                </div>

                <div class="cartoon-stage reveal-pop scroll-parallax-2d" data-parallax-2d style="--stagger:1;">
                  <div class="cartoon-stage-card is-red">
                    <div class="cartoon-art-wrap" style="min-height:142px;">
                      ${SECTION_ART.culinaryCombo}
                    </div>
                    <div class="row-wrap" style="justify-content:center;gap:6px;">
                      <span class="cartoon-stage-chip">STOK TERSEDIA</span>
                      <span class="cartoon-stage-chip" style="background:var(--butter);">KURASI UMKM</span>
                    </div>
                  </div>
                </div>
              </div>

              <div class="featured-dishes-grid scroll-reveal" style="--stagger:1;">${dishCards}</div>
            </div>
          </section>
        `
        : ''
    }

    <section id="cara-kerja" class="section-band-cream">
      <div class="container stack-lg">
        <div class="manga-chapter-head reveal-slide-l" style="--stagger:0;">
          <div>
            <div class="manga-chapter-kicker">
              <span class="manga-chapter-num">03</span>
              <span>Alur Pelanggan</span>
            </div>
            <h2 class="font-display" style="font-size:var(--text-section);color:var(--ink);">Cara kerja untuk pelanggan</h2>
          </div>
          <span class="badge badge-warn">Tanpa Akun untuk Jelajah</span>
        </div>

        <div class="journey-grid-4">
          <article class="journey-step-card reveal-pop" style="--stagger:1;">
            <div class="row-between">
              <span class="badge badge-warn">01 &bull; DATANG</span>
              <span class="mono-code text-soft" style="font-size:0.7rem;">TANPA AKUN</span>
            </div>
            <div class="journey-step-art">
              <div class="stage-food-float">${CUSTOMER_JOURNEY_ART.browse}</div>
            </div>
            <div>
              <h3 style="font-size:1.02rem;">Buka kedai</h3>
              <p class="text-muted" style="font-size:0.84rem;margin-top:4px;">Cari kedai &amp; foodcourt tanpa login.</p>
            </div>
          </article>

          <article class="journey-step-card reveal-pop" style="--stagger:2;">
            <div class="row-between">
              <span class="badge badge-ink">02 &bull; QR / MENU</span>
              <span class="mono-code text-soft" style="font-size:0.7rem;">PILIH</span>
            </div>
            <div class="journey-step-art">
              <div>${CUSTOMER_JOURNEY_ART.scan}</div>
            </div>
            <div>
              <h3 style="font-size:1.02rem;">Scan &amp; pilih menu</h3>
              <p class="text-muted" style="font-size:0.84rem;margin-top:4px;">Dine-in, Take away, atau Pre-order.</p>
            </div>
          </article>

          <article class="journey-step-card reveal-pop" style="--stagger:3;">
            <div class="row-between">
              <span class="badge badge-cobalt">03 &bull; BAYAR</span>
              <span class="mono-code text-soft" style="font-size:0.7rem;">LANGSUNG</span>
            </div>
            <div class="journey-step-art">
              <div class="stage-food-float" style="animation-delay:-0.9s;">${CUSTOMER_JOURNEY_ART.pay}</div>
            </div>
            <div>
              <h3 style="font-size:1.02rem;">Bayar ke toko</h3>
              <p class="text-muted" style="font-size:0.84rem;margin-top:4px;">Tunai kasir, QRIS, atau Transfer.</p>
            </div>
          </article>

          <article class="journey-step-card reveal-pop" style="--stagger:4;">
            <div class="row-between">
              <span class="badge badge-ok">04 &bull; AMBIL</span>
              <span class="mono-code text-soft" style="font-size:0.7rem;">ANTREAN QR</span>
            </div>
            <div class="journey-step-art">
              <div class="stage-food-float" style="animation-delay:-1.6s;">${CUSTOMER_JOURNEY_ART.pickup}</div>
            </div>
            <div>
              <h3 style="font-size:1.02rem;">Pantau &amp; ambil</h3>
              <p class="text-muted" style="font-size:0.84rem;margin-top:4px;">Tunjukkan QR antrean lalu beri ulasan.</p>
            </div>
          </article>
        </div>
      </div>
    </section>

    <section class="section-band-cream is-last-band">
      <div class="container">
        <div class="umkm-bento-grid">
          <div class="umkm-bento-lead reveal-slide-l" style="--stagger:0;">
            <div class="stack-sm">
              <span class="badge badge-warn" style="align-self:flex-start;">UNTUK PEMILIK UMKM KULINER</span>
              <h2 class="font-display" style="font-size:clamp(1.38rem,2.4vw,1.76rem);color:var(--on-rail-text);line-height:1.18;">
                Etalase online, kasir POS, &amp; simulasi bisnis dalam satu tempat
              </h2>
            </div>

            <div style="background:var(--cream-card);color:var(--ink);border:2px solid var(--border-ink);border-radius:var(--radius-md);padding:14px 16px;display:flex;align-items:center;gap:14px;flex-wrap:wrap;">
              <div style="width:104px;flex-shrink:0;">${CARTOON_SCENES.merchantCounter}</div>
              <div style="flex:1;min-width:170px;display:flex;flex-direction:column;gap:8px;">
                <div class="row-between" style="font-size:0.74rem;font-family:var(--font-mono);font-weight:700;">
                  <span>WORKFLOW MITRA</span>
                  <span class="badge badge-ok" style="padding:2px 8px;font-size:0.64rem;">TERINTEGRASI</span>
                </div>
                <div style="display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:6px;font-size:0.74rem;font-weight:700;text-align:center;">
                  <div style="padding:7px 4px;border:1.5px solid var(--border-ink);border-radius:8px;background:var(--cream);">Etalase</div>
                  <div style="padding:7px 4px;border:1.5px solid #221D19;border-radius:8px;background:var(--butter);color:var(--on-butter-text);">Kasir POS</div>
                  <div style="padding:7px 4px;border:1.5px solid var(--border-ink);border-radius:8px;background:var(--tomato-soft);color:var(--tomato-deep);">BEP &amp; Laba</div>
                </div>
              </div>
            </div>

            <div class="row-between">
              <a href="#/register?role=owner" class="btn btn-yellow">Daftarkan Toko Sekarang &rarr;</a>
              <span class="mono-code" style="font-size:0.74rem;color:var(--on-rail-muted);">Tanpa potongan komisi</span>
            </div>
          </div>

          <div class="umkm-bento-stack reveal-slide-r" style="--stagger:1;">
            <div class="paper-panel" style="padding:14px 16px;border-left:5px solid var(--tomato);display:flex;align-items:center;gap:14px;">
              <div class="cartoon-mini-svg" style="width:46px;height:38px;">${MERCHANT_MINI_ART.settings}</div>
              <div style="flex:1;min-width:0;">
                <strong class="umkm-pillar-title">Halaman Toko Sendiri</strong>
                <p class="umkm-pillar-desc" style="font-size:0.84rem;">Profil, Maps, menu, &amp; QR siap cetak.</p>
              </div>
            </div>

            <div class="paper-panel" style="padding:14px 16px;border-left:5px solid var(--burnt-orange);display:flex;align-items:center;gap:14px;">
              <div class="cartoon-mini-svg" style="width:46px;height:38px;">${MERCHANT_MINI_ART.pos}</div>
              <div style="flex:1;min-width:0;">
                <strong class="umkm-pillar-title">Mode Kasir (POS)</strong>
                <p class="umkm-pillar-desc" style="font-size:0.84rem;">PIN pemilik, tunai/QRIS, stok &amp; struk instan.</p>
              </div>
            </div>

            <div class="paper-panel" style="padding:14px 16px;border-left:5px solid var(--ink);display:flex;align-items:center;gap:14px;">
              <div class="cartoon-mini-svg" style="width:46px;height:38px;">${MERCHANT_MINI_ART.reports}</div>
              <div style="flex:1;min-width:0;">
                <strong class="umkm-pillar-title">Laporan Laba Real-time</strong>
                <p class="umkm-pillar-desc" style="font-size:0.84rem;">Omzet online + kasir, HPP, &amp; biaya ops.</p>
              </div>
            </div>

            <div class="paper-panel" style="padding:14px 16px;border-left:5px solid var(--tomato-deep);display:flex;align-items:center;gap:14px;">
              <div class="cartoon-mini-svg" style="width:46px;height:38px;">${MERCHANT_MINI_ART.simulation}</div>
              <div style="flex:1;min-width:0;">
                <strong class="umkm-pillar-title">Simulasi Bisnis &amp; BEP</strong>
                <p class="umkm-pillar-desc" style="font-size:0.84rem;">Modal awal, target penjualan, &amp; 3 skenario BEP.</p>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  `;

  return renderPublicShell('/', html);
}
