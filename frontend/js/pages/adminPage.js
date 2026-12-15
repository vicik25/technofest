/**
 * pages/adminPage.js — Platform Admin Dashboard (/admin/stores)
 * Store verification, Store management, Review moderation, Foodcourt/Venue management.
 */

import { ICONS, renderStars } from '../icons.js';
import { ADMIN_ART } from '../foodArt.js';
import { getState } from '../state.js';
import { fetchVenues, getCurrentProfile } from '../services/apiAdapter.js';
import { renderAssetLogo } from '../components/cards.js';
import { renderEmptyState } from '../components/feedback.js';
import { renderAdminMobileDock, renderPublicShell, renderThemeToggleBtn } from '../components/shell.js';
import { CATEGORY_LABELS, escapeHtml, formatDateTimeId } from '../utils.js';

function getSafeExternalUrl(url) {
  const raw = String(url || '').trim();
  if (!raw || !/^https?:\/\//i.test(raw)) return null;
  return raw;
}

function formatCompactUrlLabel(url) {
  try {
    const parsed = new URL(url);
    const tail = `${parsed.pathname}${parsed.search}`.replace(/\/$/, '');
    const clipped = tail.length > 34 ? `${tail.slice(0, 34)}…` : tail;
    return `${parsed.host}${clipped}`;
  } catch {
    return url.length > 48 ? `${url.slice(0, 48)}…` : url;
  }
}

export const adminVenueDraft = {
  id: null,
  nama: '',
  alamat: '',
  area: '',
  maps_url: '',
  tableCount: 8,
};

export const adminFilterDraft = {
  storeSearch: '',
  storeMode: 'all',
  storeStatus: 'all',
  reviewFilter: 'all',
};

export function renderAdminPage() {
  const profile = getCurrentProfile();
  if (!profile) {
    return renderPublicShell(
      '/admin/stores',
      `<div class="container page-section">
        <div class="paper-panel paper-panel-accent-red stack-md" style="max-width:520px;margin:auto;text-align:center;padding:34px;">
          <h1 class="font-display" style="font-size:1.45rem;color:var(--ink);">Dashboard Admin FINDINEER</h1>
          <p class="text-muted">Halaman ini khusus Admin Platform untuk verifikasi toko Public, moderasi ulasan, dan kelola foodcourt.</p>
          <div class="row-wrap" style="justify-content:center;">
            <a href="#/login?redirect=/admin/stores" class="btn btn-primary">Masuk Admin</a>
            <button type="button" class="btn btn-yellow" data-action="demo-login" data-role="admin" data-redirect="/admin/stores">Masuk Admin Demo</button>
          </div>
        </div>
      </div>`
    );
  }

  if (profile.role !== 'admin') {
    return renderPublicShell(
      '/admin/stores',
      `<div class="container page-section">
        <div class="paper-panel paper-panel-accent-red stack-md" style="max-width:540px;margin:auto;">
          <span class="badge badge-err" style="align-self:flex-start;">Akses Ditolak</span>
          <h1 class="font-display" style="font-size:1.35rem;">Halaman Khusus Admin Platform</h1>
          <p class="text-muted">Akun kamu saat ini berperan sebagai <strong>${escapeHtml(profile.role)}</strong> dan tidak memiliki akses ke operasi admin.</p>
          <div class="row-wrap">
            <a href="${profile.role === 'owner' ? '#/owner/dashboard' : '#/kedai'}" class="btn btn-primary">Kembali ke Halaman Utama</a>
            <a href="#/account" class="btn btn-outline">Buka Akun</a>
          </div>
        </div>
      </div>`
    );
  }

  const state = getState();
  const db = state.db;
  const pendingStores = db.stores.filter((s) => s.mode_toko === 'public' && s.status_verifikasi === 'pending');
  const allReviews = db.reviews;
  const venues = fetchVenues();

  if (!state.adminSelectedStoreId && pendingStores.length > 0) {
    state.adminSelectedStoreId = pendingStores[0].id;
  }
  const selectedStore = db.stores.find((s) => s.id === state.adminSelectedStoreId) || pendingStores[0];

  const completenessCount = (s) => {
    let score = 0;
    if (s.nama && s.alamat) score++;
    if (s.deskripsi) score++;
    if (s.maps_url) score++;
    if (s.logo_url || s.jam_buka) score++;
    return score;
  };

  let tabContent = '';
  if (state.adminTab === 'verification') {
    const isVerifying = Boolean(state.submittingKeys['admin-verify']);
    tabContent = `
      <div class="admin-split">
        <div class="stack-md">
          <div class="data-table-wrap">
            <table class="data-table">
              <thead><tr><th>Toko</th><th>Pemilik</th><th>Kategori</th><th>Daftar</th><th>Kelengkapan</th></tr></thead>
              <tbody>
                ${
                  pendingStores.length > 0
                    ? pendingStores
                        .map((s) => {
                          const owner = s.owner || db.profiles.find((p) => p.id === s.owner_id);
                          const comp = completenessCount(s);
                          const isSel = selectedStore?.id === s.id;
                          return `
                            <tr class="${isSel ? 'is-selected-row' : ''}" style="cursor:pointer;" data-action="admin-select-store" data-store-id="${escapeHtml(s.id)}">
                              <td><strong>${escapeHtml(s.nama)}</strong></td>
                              <td>${escapeHtml(owner?.nama || s.pemilik_nama || 'Pemilik')}</td>
                              <td>${escapeHtml(CATEGORY_LABELS[s.kategori] || s.kategori)}</td>
                              <td>${escapeHtml(formatDateTimeId(s.created_at).split(',')[0])}</td>
                              <td><span class="badge ${comp === 4 ? 'badge-ok' : 'badge-warn'}">${comp}/4</span></td>
                            </tr>
                          `;
                        })
                        .join('')
                    : `<tr><td colspan="5" class="text-muted">Tidak ada antrean toko Public yang menunggu verifikasi.</td></tr>`
                }
              </tbody>
            </table>
          </div>
          <p class="text-muted" style="font-size:0.82rem;">
            Khusus toko Public; toko Private POS aktif otomatis.
          </p>
        </div>

        ${
          selectedStore
            ? (() => {
                const owner = selectedStore.owner || db.profiles.find((p) => p.id === selectedStore.owner_id);
                const safeMapsUrl = getSafeExternalUrl(selectedStore.maps_url);
                const ownerWa = owner?.no_wa || selectedStore.pemilik_no_wa || '-';
                const ownerEmail = owner?.email || selectedStore.pemilik_email || '';
                return `
                  <aside class="paper-panel paper-panel-accent-yellow stack-md" style="min-width:0;max-width:100%;">
                    <h2 class="font-display" style="font-size:1.18rem;color:var(--ink);">Detail Pendaftaran</h2>
                    <div class="row-wrap" style="gap:12px;align-items:flex-start;min-width:0;">
                      <div class="cc-logo-monogram">${renderAssetLogo(selectedStore)}</div>
                      <div style="flex:1;min-width:0;overflow-wrap:anywhere;">
                        <strong style="font-size:1.02rem;display:block;">${escapeHtml(selectedStore.nama)}</strong>
                        <div class="text-muted" style="font-size:0.82rem;">${escapeHtml(owner?.nama || selectedStore.pemilik_nama || '-')}</div>
                        <div class="mono-code text-soft" style="font-size:0.76rem;">${escapeHtml(ownerWa)}${ownerEmail ? ` · ${escapeHtml(ownerEmail)}` : ''}</div>
                      </div>
                    </div>
                    <div class="paper-well admin-detail-list">
                      <div class="admin-detail-row">
                        <span class="text-soft" style="font-size:0.74rem;font-weight:700;">KATEGORI &amp; AREA</span>
                        <span>${escapeHtml(CATEGORY_LABELS[selectedStore.kategori] || selectedStore.kategori)} &bull; ${escapeHtml(selectedStore.area)}</span>
                      </div>
                      <div class="admin-detail-row">
                        <span class="text-soft" style="font-size:0.74rem;font-weight:700;">ALAMAT</span>
                        <span>${escapeHtml(selectedStore.alamat)}</span>
                      </div>
                      <div class="admin-detail-row">
                        <span class="text-soft" style="font-size:0.74rem;font-weight:700;">DESKRIPSI</span>
                        <span>${escapeHtml(selectedStore.deskripsi || '-')}</span>
                      </div>
                      <div class="admin-detail-row">
                        <span class="text-soft" style="font-size:0.74rem;font-weight:700;">LOKASI GOOGLE MAPS</span>
                        ${
                          safeMapsUrl
                            ? `
                              <span class="url-wrap" title="${escapeHtml(safeMapsUrl)}">${escapeHtml(formatCompactUrlLabel(safeMapsUrl))}</span>
                              <a href="${escapeHtml(safeMapsUrl)}" target="_blank" rel="noopener noreferrer" class="btn btn-sm btn-yellow" style="align-self:flex-start;margin-top:4px;">
                                ${ICONS.mapPin} <span>Buka Maps</span>
                              </a>
                            `
                            : selectedStore.maps_url
                            ? `<span class="url-wrap">${escapeHtml(selectedStore.maps_url)}</span><span class="badge badge-err" style="align-self:flex-start;">URL tidak valid</span>`
                            : '<span class="badge badge-err" style="align-self:flex-start;">Belum diisi</span>'
                        }
                      </div>
                    </div>
                    <form id="admin-verify-form" class="stack-sm" data-store-id="${escapeHtml(selectedStore.id)}">
                      <label class="field-label" for="adm-reject-reason">Alasan penolakan (jika ditolak)</label>
                      <textarea id="adm-reject-reason" name="alasan" class="textarea" placeholder="Mis. Link Google Maps tidak valid atau foto kurang jelas..."></textarea>
                      <div class="row-wrap">
                        <button type="button" class="btn btn-danger-outline" style="flex:1;" ${isVerifying ? 'disabled' : ''} data-action="admin-verify" data-decision="rejected" data-store-id="${escapeHtml(selectedStore.id)}">Tolak</button>
                        <button type="button" class="btn btn-primary" style="flex:1;" ${isVerifying ? 'disabled' : ''} data-action="admin-verify" data-decision="approved" data-store-id="${escapeHtml(selectedStore.id)}">Setujui</button>
                      </div>
                    </form>
                  </aside>
                `;
              })()
            : ''
        }
      </div>
    `;
  } else if (state.adminTab === 'reviews') {
    const filteredReviews = allReviews.filter((r) => {
      if (adminFilterDraft.reviewFilter === 'hidden') return r.disembunyikan;
      if (adminFilterDraft.reviewFilter === 'visible') return !r.disembunyikan;
      return true;
    });
    tabContent = `
      <div class="paper-panel stack-md">
        <div class="row-between">
          <div>
            <h2 style="font-size:1.08rem;">Moderasi Ulasan</h2>
            <p class="text-muted" style="font-size:0.82rem;">Sembunyikan spam tanpa menghapus riwayat.</p>
          </div>
          <div class="chip-row">
            <button type="button" class="chip ${adminFilterDraft.reviewFilter === 'all' ? 'is-active' : ''}" data-action="admin-review-filter" data-val="all">Semua (${allReviews.length})</button>
            <button type="button" class="chip ${adminFilterDraft.reviewFilter === 'visible' ? 'is-active' : ''}" data-action="admin-review-filter" data-val="visible">Tampil</button>
            <button type="button" class="chip ${adminFilterDraft.reviewFilter === 'hidden' ? 'is-active' : ''}" data-action="admin-review-filter" data-val="hidden">Disembunyikan</button>
          </div>
        </div>
        ${
          filteredReviews.length > 0
            ? `
              <div class="data-table-wrap">
                <table class="data-table">
                  <thead><tr><th>Toko</th><th>Pelanggan</th><th>Rating</th><th>Komentar</th><th>Status</th><th>Aksi</th></tr></thead>
                  <tbody>
                    ${filteredReviews
                      .map((r) => {
                        const st = r.stores || db.stores.find((s) => s.id === r.store_id);
                        return `
                          <tr>
                            <td><strong>${escapeHtml(st?.nama || '-')}</strong></td>
                            <td>${escapeHtml(r.nama_pelanggan)}</td>
                            <td>${renderStars(r.rating)}</td>
                            <td style="max-width:340px;">${escapeHtml(r.komentar || '(Tanpa komentar)')}</td>
                            <td><span class="badge ${r.disembunyikan ? 'badge-err' : 'badge-ok'}">${r.disembunyikan ? 'Disembunyikan' : 'Tampil'}</span></td>
                            <td>
                              <button type="button" class="btn btn-sm ${r.disembunyikan ? 'btn-primary' : 'btn-danger-outline'}" data-action="admin-toggle-review" data-review-id="${escapeHtml(r.id)}">
                                ${r.disembunyikan ? 'Tampilkan lagi' : 'Sembunyikan'}
                              </button>
                            </td>
                          </tr>
                        `;
                      })
                      .join('')}
                  </tbody>
                </table>
              </div>
            `
            : renderEmptyState({
                title: 'Tidak ada ulasan pada filter ini',
                description: 'Belum ada ulasan yang cocok dengan filter status saat ini.',
              })
        }
      </div>
    `;
  } else if (state.adminTab === 'stores') {
    const q = adminFilterDraft.storeSearch.trim().toLowerCase();
    const filteredStores = db.stores.filter((s) => {
      const mMode = adminFilterDraft.storeMode === 'all' || s.mode_toko === adminFilterDraft.storeMode;
      const mStatus = adminFilterDraft.storeStatus === 'all' || s.status_verifikasi === adminFilterDraft.storeStatus;
      const mSearch = !q || s.nama.toLowerCase().includes(q) || s.area.toLowerCase().includes(q);
      return mMode && mStatus && mSearch;
    });

    tabContent = `
      <div class="paper-panel stack-md">
        <div class="row-between">
          <div>
            <h2 style="font-size:1.08rem;">Direktori Kedai Terdaftar</h2>
            <p class="text-muted" style="font-size:0.84rem;">${filteredStores.length} dari ${db.stores.length} kedai ditampilkan.</p>
          </div>
          <div class="search-bar-wrap" style="max-width:300px;">
            ${ICONS.search}
            <input id="admin-store-search-input" type="search" class="input search-bar-input" placeholder="Cari toko atau area..." value="${escapeHtml(adminFilterDraft.storeSearch)}" data-action="admin-store-search" />
          </div>
        </div>

        <div class="row-between" style="padding-bottom:6px;border-bottom:1px solid var(--sand-line);">
          <div class="chip-row">
            <button type="button" class="chip ${adminFilterDraft.storeMode === 'all' ? 'is-active' : ''}" data-action="admin-store-mode" data-val="all">Semua Mode</button>
            <button type="button" class="chip ${adminFilterDraft.storeMode === 'public' ? 'is-active' : ''}" data-action="admin-store-mode" data-val="public">Public</button>
            <button type="button" class="chip ${adminFilterDraft.storeMode === 'private' ? 'is-active' : ''}" data-action="admin-store-mode" data-val="private">Private POS</button>
          </div>
          <div class="chip-row">
            <button type="button" class="chip ${adminFilterDraft.storeStatus === 'all' ? 'is-active' : ''}" data-action="admin-store-status" data-val="all">Semua Status</button>
            <button type="button" class="chip ${adminFilterDraft.storeStatus === 'approved' ? 'is-active' : ''}" data-action="admin-store-status" data-val="approved">Disetujui</button>
            <button type="button" class="chip ${adminFilterDraft.storeStatus === 'pending' ? 'is-active' : ''}" data-action="admin-store-status" data-val="pending">Menunggu</button>
            <button type="button" class="chip ${adminFilterDraft.storeStatus === 'rejected' ? 'is-active' : ''}" data-action="admin-store-status" data-val="rejected">Ditolak</button>
          </div>
        </div>

        <div class="data-table-wrap">
          <table class="data-table">
            <thead><tr><th>Toko</th><th>Pemilik</th><th>Mode &amp; Area</th><th>Foodcourt</th><th>Status</th></tr></thead>
            <tbody>
              ${
                filteredStores.length > 0
                  ? filteredStores
                      .map((s) => {
                        const v = s.venue_id ? db.venues.find((x) => x.id === s.venue_id) : null;
                        const owner = s.owner || db.profiles.find((p) => p.id === s.owner_id);
                        const statusLabel = s.status_verifikasi === 'approved' ? 'Disetujui' : s.status_verifikasi === 'pending' ? 'Menunggu' : 'Ditolak';
                        return `
                          <tr>
                            <td><strong>${escapeHtml(s.nama)}</strong><div class="text-soft mono-code" style="font-size:0.72rem;">/store/${escapeHtml(s.slug)}</div></td>
                            <td>${escapeHtml(owner?.nama || s.pemilik_nama || '-')}</td>
                            <td>
                              <div style="font-size:0.84rem;font-weight:600;">${s.mode_toko === 'public' ? 'Public' : 'Private POS'} &middot; ${escapeHtml(CATEGORY_LABELS[s.kategori] || s.kategori)}</div>
                              <div class="text-soft" style="font-size:0.76rem;">${escapeHtml(s.area)}</div>
                            </td>
                            <td>${v ? escapeHtml(v.nama) : '-'}</td>
                            <td><span class="badge ${s.status_verifikasi === 'approved' ? 'badge-ok' : s.status_verifikasi === 'pending' ? 'badge-warn' : 'badge-err'}">${escapeHtml(statusLabel)}</span></td>
                          </tr>
                        `;
                      })
                      .join('')
                  : `<tr><td colspan="5" class="text-muted">Tidak ada toko yang cocok dengan filter.</td></tr>`
              }
            </tbody>
          </table>
        </div>
      </div>
    `;
  } else {
    const isSavingVenue = Boolean(state.submittingKeys['admin-venue-form']);
    tabContent = `
      <div class="admin-split">
        <div class="stack-md">
          <div class="data-table-wrap">
            <table class="data-table">
              <thead><tr><th>Foodcourt</th><th>Area</th><th>Kedai</th><th>Aksi</th></tr></thead>
              <tbody>
                ${
                  venues.length > 0
                    ? venues
                        .map(
                          (v) => `
                        <tr>
                          <td><strong>${escapeHtml(v.nama)}</strong><div class="text-soft" style="font-size:0.76rem;">${escapeHtml(v.alamat)}</div></td>
                          <td>${escapeHtml(v.area)}</td>
                          <td>${v.storeCount} kedai</td>
                          <td><button type="button" class="btn btn-sm btn-outline" data-action="admin-edit-venue" data-venue-id="${escapeHtml(v.id)}">Ubah</button></td>
                        </tr>
                      `
                        )
                        .join('')
                    : `<tr><td colspan="4" class="text-muted">Belum ada kawasan foodcourt terdaftar.</td></tr>`
                }
              </tbody>
            </table>
          </div>
        </div>

        <form id="admin-venue-form" class="paper-panel paper-panel-accent-yellow stack-md">
          <div class="row-between">
            <h2 style="font-size:1.1rem;">${adminVenueDraft.id ? 'Ubah Foodcourt' : 'Tambah Foodcourt Baru'}</h2>
            ${adminVenueDraft.id ? `<button type="button" class="btn btn-sm btn-outline" data-action="admin-reset-venue">Baru</button>` : ''}
          </div>
          <div class="field">
            <label class="field-label" for="av-nama">Nama Foodcourt</label>
            <input id="av-nama" name="nama" class="input" value="${escapeHtml(adminVenueDraft.nama)}" placeholder="Foodcourt Pesisir Plaza" required />
          </div>
          <div class="field">
            <label class="field-label" for="av-alamat">Alamat lengkap</label>
            <input id="av-alamat" name="alamat" class="input" value="${escapeHtml(adminVenueDraft.alamat)}" placeholder="Jl. Pesisir No. 1, Cipatujah" required />
          </div>
          <div class="field">
            <label class="field-label" for="av-area">Area</label>
            <input id="av-area" name="area" class="input" value="${escapeHtml(adminVenueDraft.area)}" placeholder="Cipatujah" required />
          </div>
          <div class="field">
            <label class="field-label" for="av-maps">Link Google Maps (HTTPS)</label>
            <input id="av-maps" name="maps_url" type="url" class="input" value="${escapeHtml(adminVenueDraft.maps_url)}" placeholder="https://maps.app.goo.gl/..." required />
          </div>
          <button type="submit" class="btn btn-primary btn-block ${isSavingVenue ? 'is-loading' : ''}" ${isSavingVenue ? 'disabled' : ''}>
            ${isSavingVenue ? '<span class="spinner-dot"></span> Menyimpan…' : 'Simpan Foodcourt'}
          </button>
        </form>
      </div>
    `;
  }

  return `
    <div class="admin-shell">
      <header class="admin-topbar">
        <div class="row-wrap" style="gap:10px;min-width:0;">
          <a href="#/" class="brand-link" style="color:var(--on-rail-text);" title="Kembali ke Beranda FINDINEER">
            <span class="brand-mark">${ICONS.brand}</span>
            <span>FINDINEER</span>
          </a>
          <a href="#/" class="btn btn-sm btn-hero-ghost" aria-label="Kembali ke Beranda" title="Kembali ke Beranda">
            ${ICONS.home} <span class="hide-xs">Beranda</span>
          </a>
          <span class="badge badge-warn hide-xs">Admin</span>
        </div>
        <div class="row-wrap" style="gap:8px;">
          ${renderThemeToggleBtn({ darkSurface: true })}
          <button type="button" class="btn btn-sm btn-outline" data-action="open-account-menu">${ICONS.user} <span class="hide-xs">${escapeHtml(profile.nama.split(' ')[0])}</span></button>
        </div>
      </header>

      <main class="container page-section stack-lg">
        <section class="stack-md">
          <div class="row-between">
            <div class="row-wrap" style="gap:12px;">
              <div class="section-art-emblem" style="padding:6px 8px;">${ADMIN_ART.verify}</div>
              <div>
                <h1 class="font-display" style="font-size:clamp(1.25rem,2.4vw,1.6rem);">Pusat Moderasi Admin</h1>
                <p class="text-muted" style="font-size:0.82rem;">Verifikasi kedai, moderasi ulasan, &amp; foodcourt.</p>
              </div>
            </div>
          </div>

          <div class="admin-summary-strip">
            <div class="admin-metric-pill ${pendingStores.length > 0 ? 'is-attention' : ''}">
              <div>
                <div class="text-muted" style="font-size:0.74rem;font-weight:700;">Perlu Verifikasi</div>
                <strong style="font-size:1.25rem;font-family:var(--font-heading);">${pendingStores.length}</strong>
              </div>
              <span class="admin-metric-art">${ADMIN_ART.verify}</span>
            </div>
            <div class="admin-metric-pill">
              <div>
                <div class="text-muted" style="font-size:0.74rem;font-weight:700;">Kedai Terdaftar</div>
                <strong style="font-size:1.25rem;font-family:var(--font-heading);">${db.stores.length}</strong>
              </div>
              <span class="admin-metric-art">${ADMIN_ART.stores}</span>
            </div>
            <div class="admin-metric-pill">
              <div>
                <div class="text-muted" style="font-size:0.74rem;font-weight:700;">Ulasan Masuk</div>
                <strong style="font-size:1.25rem;font-family:var(--font-heading);">${allReviews.length}</strong>
              </div>
              <span class="admin-metric-art">${ADMIN_ART.reviews}</span>
            </div>
            <div class="admin-metric-pill">
              <div>
                <div class="text-muted" style="font-size:0.74rem;font-weight:700;">Foodcourt</div>
                <strong style="font-size:1.25rem;font-family:var(--font-heading);">${venues.length}</strong>
              </div>
              <span class="admin-metric-art">${ADMIN_ART.venue}</span>
            </div>
          </div>
        </section>

        <nav class="tab-strip" aria-label="Menu tugas admin">
          <button type="button" class="tab-pill ${state.adminTab === 'verification' ? 'is-active' : ''}" data-action="admin-tab" data-tab="verification">Verifikasi (${pendingStores.length})</button>
          <button type="button" class="tab-pill ${state.adminTab === 'reviews' ? 'is-active' : ''}" data-action="admin-tab" data-tab="reviews">Ulasan (${allReviews.length})</button>
          <button type="button" class="tab-pill ${state.adminTab === 'stores' ? 'is-active' : ''}" data-action="admin-tab" data-tab="stores">Kedai (${db.stores.length})</button>
          <button type="button" class="tab-pill ${state.adminTab === 'venues' ? 'is-active' : ''}" data-action="admin-tab" data-tab="venues">Foodcourt (${venues.length})</button>
        </nav>

        ${tabContent}
      </main>
      ${renderAdminMobileDock(state.adminTab, pendingStores.length)}
    </div>
  `;
}
