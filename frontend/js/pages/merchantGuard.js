/**
 * pages/merchantGuard.js — Shared role & store verification guard for Merchant pages.
 */

import { getCurrentProfile } from '../services/apiAdapter.js';
import { renderPublicShell } from '../components/shell.js';
import { escapeHtml } from '../utils.js';

export function requireOwnerStore() {
  const profile = getCurrentProfile();
  if (!profile) {
    return {
      errorHtml: renderPublicShell(
        '/owner/dashboard',
        `<div class="container page-section">
          <div class="paper-panel paper-panel-accent-red stack-md" style="max-width:540px;margin:auto;text-align:center;padding:34px;">
            <h1 class="font-display" style="font-size:1.45rem;color:var(--ink);">Dashboard Pemilik UMKM</h1>
            <p class="text-muted">Masuk sebagai Pemilik UMKM untuk mengelola toko, menu, pesanan masuk, POS, laporan, dan simulasi bisnis.</p>
            <div class="row-wrap" style="justify-content:center;">
              <a href="#/login?redirect=/owner/dashboard" class="btn btn-primary">Masuk Pemilik</a>
              <button type="button" class="btn btn-yellow" data-action="demo-login" data-role="owner" data-redirect="/owner/dashboard">Masuk Akun Demo (Budi)</button>
            </div>
          </div>
        </div>`
      ),
    };
  }
  if (profile.role !== 'owner') {
    return {
      errorHtml: renderPublicShell(
        '/owner/dashboard',
        `<div class="container page-section">
          <div class="paper-panel stack-sm" style="max-width:540px;margin:auto;">
            <h2>Akses khusus Pemilik UMKM</h2>
            <p class="text-muted">Akun saat ini berstatus <strong>${escapeHtml(profile.role)}</strong>.</p>
            <div class="row-wrap">
              <a href="#/kedai" class="btn btn-primary">Kembali ke Marketplace</a>
              <button type="button" class="btn btn-outline" data-action="demo-login" data-role="owner" data-redirect="/owner/dashboard">Beralih ke Pemilik Demo</button>
            </div>
          </div>
        </div>`
      ),
    };
  }
  return { profile, store: profile.store };
}
