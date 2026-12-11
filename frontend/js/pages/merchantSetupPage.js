/**
 * pages/merchantSetupPage.js — Owner 2-Step Store Registration (/owner/setup)
 */

import { getState } from '../state.js';
import { fetchVenues } from '../services/apiAdapter.js';
import { renderCollectibleStoreCard } from '../components/cards.js';
import { renderMediaUploadField } from '../components/feedback.js';
import { renderPublicShell } from '../components/shell.js';
import { escapeHtml, slugify } from '../utils.js';
import { requireOwnerStore } from './merchantGuard.js';
import { renderOwnerDashboard } from './merchantDashboardPage.js';

export const setupDraft = {
  nama: '',
  kategori: 'makanan_berat',
  deskripsi: '',
  alamat: '',
  area: '',
  maps_url: '',
  logo_url: '',
  foto_url: '',
  mode_toko: 'public',
  venue_id: '',
  pakai_nomor_meja: false,
  table_count: 8,
  durasi_meja_menit: 90,
};

export function renderOwnerSetupPage() {
  const { profile, store, errorHtml } = requireOwnerStore();
  if (errorHtml) return errorHtml;

  if (store && !setupDraft.nama) {
    return renderOwnerDashboard();
  }

  const state = getState();
  const venues = fetchVenues();
  const isSubmitting = Boolean(state.submittingKeys['owner-setup-form']);
  const isUploadingLogo = Boolean(state.submittingKeys['upload-setup-logo']);
  const isUploadingBanner = Boolean(state.submittingKeys['upload-setup-banner']);

  const previewStore = {
    nama: setupDraft.nama || 'Warung Kuliner Kamu',
    slug: slugify(setupDraft.nama || 'warung-kuliner-kamu'),
    kategori: setupDraft.kategori || 'makanan_berat',
    deskripsi: setupDraft.deskripsi || 'Deskripsi singkat menu unggulan dan jam buka kedaimu tampil di kartu ini.',
    area: setupDraft.area || 'Kecamatan',
    logo_url: setupDraft.logo_url,
    foto_url: setupDraft.foto_url,
    rating_avg: 5,
    rating_count: 0,
    metode_aktif: { dine_in: true, take_away: true, pre_order: false },
    jam_buka: {
      '0': { open: '09:00', close: '21:00', closed: false },
      '1': { open: '09:00', close: '21:00', closed: false },
      '2': { open: '09:00', close: '21:00', closed: false },
      '3': { open: '09:00', close: '21:00', closed: false },
      '4': { open: '09:00', close: '21:00', closed: false },
      '5': { open: '09:00', close: '21:00', closed: false },
      '6': { open: '09:00', close: '21:00', closed: false },
    },
    isOpenNow: true,
  };

  const html = `
    <div class="container page-section stack-lg">
      <div>
        <span class="badge badge-cobalt">Langkah 2 dari 2</span>
        <h1 class="font-display" style="font-size:1.6rem;color:var(--ink);margin-top:6px;">Lengkapi Profil Toko UMKM</h1>
        <p class="text-muted">Halo ${escapeHtml(profile.nama)}, isi identitas, alamat, link Google Maps, dan logo toko. QRIS &amp; rekening bisa diatur nanti di Pengaturan Toko.</p>
      </div>

      <div class="settings-split">
        <form id="owner-setup-form" class="paper-panel paper-panel-accent-red stack-md">
          <div class="row-wrap">
            <div class="field" style="flex:1;min-width:200px;">
              <label class="field-label" for="setup-nama">Nama toko</label>
              <input id="setup-nama" name="nama" class="input" placeholder="Warung Ayam Geprek Pesisir" value="${escapeHtml(setupDraft.nama)}" data-action="setup-field" required />
            </div>
            <div class="field" style="min-width:190px;">
              <label class="field-label" for="setup-kat">Kategori</label>
              <select id="setup-kat" name="kategori" class="select" data-action="setup-field">
                <option value="makanan_berat" ${setupDraft.kategori === 'makanan_berat' ? 'selected' : ''}>Makanan berat</option>
                <option value="kopi_minuman" ${setupDraft.kategori === 'kopi_minuman' ? 'selected' : ''}>Kopi &amp; minuman</option>
                <option value="jajanan_kue" ${setupDraft.kategori === 'jajanan_kue' ? 'selected' : ''}>Jajanan &amp; kue</option>
              </select>
            </div>
          </div>

          <div class="field">
            <label class="field-label" for="setup-desc">
              <span>Deskripsi toko (maks. 300 karakter)</span>
              <span class="field-hint">${setupDraft.deskripsi.length}/300</span>
            </label>
            <textarea id="setup-desc" name="deskripsi" maxlength="300" class="textarea" placeholder="Ayam geprek sambal korek segar setiap hari..." data-action="setup-field" required>${escapeHtml(setupDraft.deskripsi)}</textarea>
          </div>

          <div class="row-wrap">
            <div class="field" style="flex:1.3;min-width:210px;">
              <label class="field-label" for="setup-alamat">Alamat lengkap</label>
              <input id="setup-alamat" name="alamat" class="input" placeholder="Jl. Pesisir No. 12, Kec. Cipatujah" value="${escapeHtml(setupDraft.alamat)}" data-action="setup-field" required />
            </div>
            <div class="field" style="flex:0.7;min-width:150px;">
              <label class="field-label" for="setup-area">Area / Kecamatan</label>
              <input id="setup-area" name="area" class="input" placeholder="Cipatujah" value="${escapeHtml(setupDraft.area)}" data-action="setup-field" required />
            </div>
          </div>

          <div class="field">
            <label class="field-label" for="setup-maps">Link Google Maps (wajib HTTPS)</label>
            <input id="setup-maps" name="maps_url" type="url" class="input" placeholder="https://maps.app.goo.gl/xxxxx" value="${escapeHtml(setupDraft.maps_url)}" data-action="setup-field" required />
            <span class="field-hint">Hanya domain google.com/maps atau maps.app.goo.gl.</span>
          </div>

          <div class="row-wrap" style="align-items:stretch;">
            <div style="flex:1;min-width:210px;">
              ${renderMediaUploadField({
                label: 'Logo toko',
                required: true,
                currentUrl: setupDraft.logo_url,
                uploadAction: 'setup-upload-logo',
                removeAction: 'setup-remove-media',
                field: 'logo_url',
                isLogo: true,
                isUploading: isUploadingLogo,
                hint: 'Wajib diisi. Digunakan juga sebagai fallback jika banner kosong.',
              })}
            </div>
            <div style="flex:1.2;min-width:220px;">
              ${renderMediaUploadField({
                label: 'Foto banner toko',
                required: false,
                currentUrl: setupDraft.foto_url,
                uploadAction: 'setup-upload-banner',
                removeAction: 'setup-remove-media',
                field: 'foto_url',
                isLogo: false,
                isUploading: isUploadingBanner,
                hint: 'Opsional. Jika kosong, logo toko tampil sebagai visual utama.',
              })}
            </div>
          </div>

          <div class="row-wrap">
            <div class="field" style="flex:1;min-width:190px;">
              <label class="field-label" for="setup-mode">Mode toko</label>
              <select id="setup-mode" name="mode_toko" class="select" data-action="setup-field">
                <option value="public" ${setupDraft.mode_toko === 'public' ? 'selected' : ''}>Public Store (Tampil di marketplace, butuh ACC admin)</option>
                <option value="private" ${setupDraft.mode_toko === 'private' ? 'selected' : ''}>Private POS (Langsung aktif tanpa verifikasi)</option>
              </select>
            </div>
            <div class="field" style="flex:1;min-width:190px;">
              <label class="field-label" for="setup-venue">Lokasi Foodcourt (opsional)</label>
              <select id="setup-venue" name="venue_id" class="select" data-action="setup-field">
                <option value="">Berdiri sendiri (Bukan di foodcourt)</option>
                ${venues.map((v) => `<option value="${escapeHtml(v.id)}" ${setupDraft.venue_id === v.id ? 'selected' : ''}>${escapeHtml(v.nama)}</option>`).join('')}
              </select>
            </div>
          </div>

          ${
            setupDraft.venue_id
              ? `<div class="notice-banner is-cobalt">Pengaturan nomor meja hanya tersedia untuk kedai di luar foodcourt.</div>`
              : `
                <div class="paper-well stack-sm">
                  <label class="checkbox-row">
                    <input type="checkbox" name="pakai_nomor_meja" data-action="setup-field" ${setupDraft.pakai_nomor_meja ? 'checked' : ''} />
                    <span><strong>Pakai nomor meja</strong> (opsional — jika nonaktif, pelanggan cukup mengisi nama)</span>
                  </label>
                  ${
                    setupDraft.pakai_nomor_meja
                      ? `
                        <div class="row-wrap">
                          <div class="field" style="flex:1;min-width:150px;">
                            <label class="field-label" for="setup-tbl-cnt">Jumlah meja</label>
                            <input id="setup-tbl-cnt" name="table_count" type="number" min="1" max="40" class="input" value="${Number(setupDraft.table_count) || 8}" data-action="setup-field" required />
                          </div>
                          <div class="field" style="flex:1;min-width:150px;">
                            <label class="field-label" for="setup-tbl-dur">Lama pemakaian (menit)</label>
                            <input id="setup-tbl-dur" name="durasi_meja_menit" type="number" min="15" max="240" class="input" value="${Number(setupDraft.durasi_meja_menit) || 90}" data-action="setup-field" required />
                          </div>
                        </div>
                      `
                      : ''
                  }
                </div>
              `
          }

          <button type="submit" class="btn btn-lg btn-primary btn-block ${isSubmitting ? 'is-loading' : ''}" ${isSubmitting ? 'disabled' : ''}>
            ${
              isSubmitting
                ? '<span class="spinner-dot"></span> Menyimpan profil toko…'
                : setupDraft.mode_toko === 'private'
                ? 'Simpan & Aktifkan Private POS'
                : 'Simpan & Kirim ke Admin'
            }
          </button>
        </form>

        <aside class="paper-panel stack-md sticky-aside">
          <h2 class="font-display" style="font-size:1.15rem;color:var(--ink);">Pratinjau Kartu Toko</h2>
          ${renderCollectibleStoreCard(previewStore)}
          <p class="text-muted" style="font-size:0.82rem;">
            Link toko: <span class="mono-code">/store/${escapeHtml(previewStore.slug)}</span><br/>
            Jika banner tidak diunggah, kartu toko otomatis menampilkan logo secara proporsional.
          </p>
        </aside>
      </div>
    </div>
  `;

  return renderPublicShell('/owner/setup', html);
}
