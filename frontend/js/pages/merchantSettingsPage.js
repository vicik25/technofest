/**
 * pages/merchantSettingsPage.js — Store Profile, Media Upload, Payment & Table Rules (/owner/settings)
 */

import { ICONS } from '../icons.js';
import { MERCHANT_MINI_ART } from '../foodArt.js';
import { getState } from '../state.js';
import {
  fetchVenues,
  getStorePaymentInfo,
  getStoreTablesForStore,
} from '../services/apiAdapter.js';
import { renderStoreBannerVisual } from '../components/cards.js';
import { renderMediaUploadField } from '../components/feedback.js';
import { renderMerchantShell } from '../components/shell.js';
import { escapeHtml } from '../utils.js';
import { requireOwnerStore } from './merchantGuard.js';
import { renderOwnerSetupPage } from './merchantSetupPage.js';

export const settingsDraft = {
  storeId: null,
  nama: undefined,
  area: undefined,
  kategori: undefined,
  logo_url: undefined,
  foto_url: undefined,
  qris_url: undefined,
  venue_id: undefined,
  pakai_nomor_meja: undefined,
};

export function renderOwnerSettings() {
  const { store, errorHtml } = requireOwnerStore();
  if (errorHtml) return errorHtml;
  if (!store) return renderOwnerSetupPage();

  if (settingsDraft.storeId !== store.id) {
    settingsDraft.storeId = store.id;
    settingsDraft.nama = store.nama || '';
    settingsDraft.area = store.area || '';
    settingsDraft.kategori = store.kategori || 'makanan_berat';
    settingsDraft.logo_url = store.logo_url || '';
    settingsDraft.foto_url = store.foto_url || '';
    settingsDraft.venue_id = store.venue_id || '';
    settingsDraft.pakai_nomor_meja = Boolean(store.pakai_nomor_meja);
    const pInfo = getStorePaymentInfo(store.id);
    settingsDraft.qris_url = pInfo?.qris_url || '';
  }

  const state = getState();
  const venues = fetchVenues();
  const paymentInfo = getStorePaymentInfo(store.id) || {};
  const tables = getStoreTablesForStore(store);
  const sampleMon = store.jam_buka?.['1'] || { open: '09:00', close: '21:00', closed: false };

  const activeVenueId = settingsDraft.venue_id !== undefined ? settingsDraft.venue_id : store.venue_id || '';
  const useTables =
    settingsDraft.pakai_nomor_meja !== undefined ? Boolean(settingsDraft.pakai_nomor_meja) : Boolean(store.pakai_nomor_meja);
  const previewStore = {
    ...store,
    nama: settingsDraft.nama !== undefined ? settingsDraft.nama : store.nama,
    area: settingsDraft.area !== undefined ? settingsDraft.area : store.area,
    kategori: settingsDraft.kategori !== undefined ? settingsDraft.kategori : store.kategori,
    logo_url: settingsDraft.logo_url !== undefined ? settingsDraft.logo_url : store.logo_url,
    foto_url: settingsDraft.foto_url !== undefined ? settingsDraft.foto_url : store.foto_url,
  };
  const isSubmitting = Boolean(state.submittingKeys['owner-settings-form']);
  const isUploadingLogo = Boolean(state.submittingKeys['upload-settings-logo_url']);
  const isUploadingBanner = Boolean(state.submittingKeys['upload-settings-foto_url']);
  const isUploadingQris = Boolean(state.submittingKeys['upload-settings-qris_url']);

  const body = `
    <div class="merchant-page-opener reveal-card">
      <div class="row-wrap" style="gap:14px;">
        <div class="cartoon-mini-svg">${MERCHANT_MINI_ART.settings}</div>
        <div>
          <strong style="font-size:1.04rem;color:var(--ink);">Identitas Toko, Pembayaran &amp; Meja</strong>
          <div class="text-muted" style="font-size:0.82rem;">Logo, banner, metode bayar, jam buka, &amp; PIN kasir.</div>
        </div>
      </div>
      <span class="badge badge-muted">${store.mode_toko === 'public' ? 'Public Store' : 'Private POS'}</span>
    </div>

    <form id="owner-settings-form" class="stack-lg">
      <div class="settings-split">
        <div class="paper-panel stack-md">
          <h2 style="font-size:1.1rem;">Profil &amp; Media Toko</h2>
          <div class="field">
            <label class="field-label" for="set-nama">
              <span>Nama toko</span>
              <span class="mono-code text-cobalt" style="font-size:0.76rem;">/store/${escapeHtml(store.slug)}</span>
            </label>
            <input id="set-nama" name="nama" class="input" value="${escapeHtml(previewStore.nama)}" data-action="settings-field" required />
          </div>
          <div class="row-wrap">
            <div class="field" style="flex:1;">
              <label class="field-label" for="set-kat">Kategori</label>
              <select id="set-kat" name="kategori" class="select" data-action="settings-field">
                <option value="makanan_berat" ${previewStore.kategori === 'makanan_berat' ? 'selected' : ''}>Makanan berat</option>
                <option value="kopi_minuman" ${previewStore.kategori === 'kopi_minuman' ? 'selected' : ''}>Kopi &amp; minuman</option>
                <option value="jajanan_kue" ${previewStore.kategori === 'jajanan_kue' ? 'selected' : ''}>Jajanan &amp; kue</option>
              </select>
            </div>
            <div class="field" style="flex:1;">
              <label class="field-label" for="set-mode">Mode toko</label>
              <select id="set-mode" name="mode_toko" class="select">
                <option value="public" ${store.mode_toko === 'public' ? 'selected' : ''}>Public Store</option>
                <option value="private" ${store.mode_toko === 'private' ? 'selected' : ''}>Private POS</option>
              </select>
            </div>
          </div>

          <div class="field">
            <label class="field-label" for="set-desc">Deskripsi</label>
            <textarea id="set-desc" name="deskripsi" maxlength="300" class="textarea" required>${escapeHtml(store.deskripsi)}</textarea>
          </div>

          <div class="row-wrap">
            <div class="field" style="flex:1.3;">
              <label class="field-label" for="set-alamat">Alamat</label>
              <input id="set-alamat" name="alamat" class="input" value="${escapeHtml(store.alamat)}" required />
            </div>
            <div class="field" style="flex:0.7;">
              <label class="field-label" for="set-area">Area</label>
              <input id="set-area" name="area" class="input" value="${escapeHtml(previewStore.area)}" data-action="settings-field" required />
            </div>
          </div>

          <div class="field">
            <label class="field-label" for="set-maps">Link Google Maps</label>
            <input id="set-maps" name="maps_url" type="url" class="input" value="${escapeHtml(store.maps_url)}" required />
          </div>

          <div class="field">
            <span class="field-label">Pratinjau Banner Toko</span>
            <div id="settings-banner-preview" class="storefront-banner" style="height:132px;border:var(--border-subtle);border-radius:var(--radius-md);">
              ${renderStoreBannerVisual(previewStore, { showMeta: true })}
            </div>
          </div>

          <div class="row-wrap" style="align-items:stretch;">
            <div style="flex:1;min-width:210px;">
              ${renderMediaUploadField({
                label: 'Logo toko',
                required: true,
                currentUrl: settingsDraft.logo_url,
                uploadAction: 'settings-upload',
                removeAction: 'settings-remove-media',
                field: 'logo_url',
                isLogo: true,
                isUploading: isUploadingLogo,
                hint: 'Wajib ada. Tersimpan otomatis saat pengaturan disimpan.',
              })}
            </div>
            <div style="flex:1.2;min-width:220px;">
              ${renderMediaUploadField({
                label: 'Foto banner toko',
                required: false,
                currentUrl: settingsDraft.foto_url,
                uploadAction: 'settings-upload',
                removeAction: 'settings-remove-media',
                field: 'foto_url',
                isLogo: false,
                isUploading: isUploadingBanner,
                hint: 'Opsional. Jika dihapus, logo toko tampil sebagai banner.',
              })}
            </div>
          </div>

          <div class="field">
            <label class="field-label" for="set-venue">Lokasi Foodcourt (opsional)</label>
            <select id="set-venue" name="venue_id" class="select" data-action="settings-venue-change">
              <option value="">Berdiri sendiri (bukan foodcourt)</option>
              ${venues.map((v) => `<option value="${escapeHtml(v.id)}" ${activeVenueId === v.id ? 'selected' : ''}>${escapeHtml(v.nama)}</option>`).join('')}
            </select>
          </div>

          <div class="field">
            <span class="field-label">Metode pesanan aktif</span>
            <div class="row-wrap">
              <label class="checkbox-row"><input type="checkbox" name="mode_take_away" ${store.metode_aktif?.take_away ? 'checked' : ''}/> Take away</label>
              <label class="checkbox-row"><input type="checkbox" name="mode_dine_in" ${store.metode_aktif?.dine_in ? 'checked' : ''}/> Dine-in</label>
              <label class="checkbox-row"><input type="checkbox" name="mode_pre_order" ${store.metode_aktif?.pre_order ? 'checked' : ''}/> Pre-order</label>
            </div>
          </div>

          <div class="row-wrap">
            <div class="field" style="flex:1;">
              <label class="field-label" for="set-open">Jam buka harian</label>
              <input id="set-open" name="jam_buka_open" type="time" class="input" value="${escapeHtml(sampleMon.open || '09:00')}" />
            </div>
            <div class="field" style="flex:1;">
              <label class="field-label" for="set-close">Jam tutup harian</label>
              <input id="set-close" name="jam_buka_close" type="time" class="input" value="${escapeHtml(sampleMon.close || '21:00')}" />
            </div>
          </div>
        </div>

        <div class="stack-md">
          <div class="paper-panel paper-panel-accent-yellow stack-md">
            <h2 style="font-size:1.1rem;">Metode Pembayaran</h2>
            <p class="text-muted" style="font-size:0.82rem;">Hanya metode yang diaktifkan yang tampil di Checkout &amp; POS.</p>

            <div class="paper-well row-between">
              <div>
                <strong>Tunai di kasir</strong>
                <div class="text-soft" style="font-size:0.76rem;">Aktif secara default</div>
              </div>
              <label class="switch"><input type="checkbox" name="pay_tunai" ${store.metode_bayar_aktif?.tunai !== false ? 'checked' : ''} /><span class="switch-slider"></span></label>
            </div>

            <div class="paper-well stack-sm">
              <div class="row-between">
                <strong>QRIS Toko</strong>
                <label class="switch"><input type="checkbox" name="pay_qris" ${store.metode_bayar_aktif?.qris ? 'checked' : ''} /><span class="switch-slider"></span></label>
              </div>
              ${renderMediaUploadField({
                label: 'Gambar QRIS Toko',
                required: false,
                currentUrl: settingsDraft.qris_url,
                uploadAction: 'settings-upload',
                removeAction: 'settings-remove-media',
                field: 'qris_url',
                isLogo: true,
                isUploading: isUploadingQris,
                hint: 'Wajib diunggah sebelum mengaktifkan QRIS.',
              })}
              <input name="nama_merchant" class="input" placeholder="Nama merchant QRIS" value="${escapeHtml(paymentInfo.nama_merchant || store.nama)}" />
            </div>

            <div class="paper-well stack-sm">
              <div class="row-between">
                <strong>Transfer Bank</strong>
                <label class="switch"><input type="checkbox" name="pay_transfer" ${store.metode_bayar_aktif?.transfer ? 'checked' : ''} /><span class="switch-slider"></span></label>
              </div>
              <input name="bank" class="input" placeholder="Nama Bank (mis. Bank BCA)" value="${escapeHtml(paymentInfo.bank || '')}" />
              <div class="row-wrap">
                <input name="no_rekening" class="input" style="flex:1;" placeholder="Nomor rekening" value="${escapeHtml(paymentInfo.no_rekening || '')}" />
                <input name="atas_nama" class="input" style="flex:1;" placeholder="Atas nama" value="${escapeHtml(paymentInfo.atas_nama || '')}" />
              </div>
            </div>
          </div>

          <div class="paper-panel stack-md">
            <h2 style="font-size:1.1rem;">Meja &amp; PIN Mode Kasir</h2>
            ${
              activeVenueId
                ? `<div class="notice-banner is-cobalt">Kedai berada di kawasan foodcourt. Pengaturan nomor meja per kedai dinonaktifkan; pesanan dine-in menggunakan nama pemesan.</div>`
                : `
                  <label class="checkbox-row">
                    <input type="checkbox" name="pakai_nomor_meja" data-action="settings-toggle-table" ${useTables ? 'checked' : ''} />
                    <span><strong>Pakai nomor meja</strong> (jika mati, pelanggan langsung checkout tanpa memilih meja)</span>
                  </label>
                  <div class="row-wrap">
                    <div class="field" style="flex:1;">
                      <label class="field-label" for="set-tbl-cnt">Jumlah meja</label>
                      <input id="set-tbl-cnt" name="table_count" type="number" min="1" max="40" class="input" value="${tables.length || 8}" ${useTables ? '' : 'disabled'} />
                    </div>
                    <div class="field" style="flex:1;">
                      <label class="field-label" for="set-tbl-dur">Lama pemakaian (menit)</label>
                      <input id="set-tbl-dur" name="durasi_meja_menit" type="number" min="15" max="240" class="input" value="${store.durasi_meja_menit || 90}" ${useTables ? '' : 'disabled'} />
                    </div>
                  </div>
                `
            }

            <div class="field">
              <label class="field-label" for="set-pin">PIN Mode Kasir (4–6 angka)</label>
              <input id="set-pin" name="pin" type="password" pattern="[0-9]{4,6}" maxlength="6" class="input" placeholder="Kosongkan jika tidak mengubah PIN" />
              <span class="field-hint">PIN demo bawaan: <code>1234</code></span>
            </div>
          </div>

          ${
            store.mode_toko === 'public' && store.status_verifikasi === 'approved'
              ? `
                <div class="paper-panel stack-sm">
                  <h2 style="font-size:1.05rem;">Bagikan Toko</h2>
                  <p class="text-muted" style="font-size:0.82rem;">Salin link toko atau unduh QR code siap cetak untuk meja kasir.</p>
                  <button type="button" class="btn btn-yellow btn-block" data-action="share-store" data-store-id="${escapeHtml(store.id)}">${ICONS.qr} Buka Link &amp; QR Code Toko</button>
                </div>
              `
              : ''
          }
        </div>
      </div>

      <button type="submit" class="btn btn-lg btn-primary btn-block ${isSubmitting ? 'is-loading' : ''}" ${isSubmitting ? 'disabled' : ''}>
        ${isSubmitting ? '<span class="spinner-dot"></span> Menyimpan pengaturan…' : 'Simpan perubahan pengaturan toko'}
      </button>
    </form>
  `;

  return renderMerchantShell('/owner/settings', 'Pengaturan toko', body);
}
