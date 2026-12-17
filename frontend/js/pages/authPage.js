/**
 * pages/authPage.js — Login & Register (/login, /register)
 */

import { ICONS } from '../icons.js';
import { SECTION_ART } from '../foodArt.js';
import { getState } from '../state.js';
import { renderPublicShell } from '../components/shell.js';
import { escapeHtml } from '../utils.js';

export function renderAuthPage({ mode = 'login', defaultRole = 'customer', redirectTo = '' } = {}) {
  const state = getState();
  const hasGuestCart = state.cart.items.length > 0;
  const isSubmitting = Boolean(state.submittingKeys[mode === 'login' ? 'login-form' : 'register-form']);

  const html = `
    <div class="container page-section">
      <div class="auth-split">
        <div class="auth-cobalt-pane">
          <div class="stack-md">
            <div class="row-wrap">
              <span class="brand-mark brand-mark-image"><img src="./assets/images/brand-logo.png" alt="" /></span>
              <strong class="font-display" style="font-size:1.3rem;">FINDINEER</strong>
            </div>
            <h1 class="hero-title" style="font-size:2.05rem;color:var(--on-hero-text);line-height:1.12;">
              Pesan kuliner lokal
              <span class="badge badge-warn" style="font-size:0.95rem;padding:4px 10px;margin-top:6px;">tanpa kurir!</span>
            </h1>
            <div class="page-hero-art-box" style="margin-block:4px;">
              ${SECTION_ART.culinaryCombo}
            </div>
            <p style="color:var(--on-hero-sub);font-size:0.9rem;line-height:1.5;">
              Masuk dengan nama &amp; WhatsApp untuk pesan atau kelola UMKM.
            </p>
          </div>

          <div class="stack-sm" data-demo-only style="border-top:1.5px solid rgba(255,243,223,0.3);padding-top:18px;">
            <strong style="font-size:0.86rem;color:var(--butter);">Coba Cepat Akun Demo:</strong>
            <div class="row-wrap">
              <button type="button" class="btn btn-sm btn-yellow" data-action="demo-login" data-role="customer">Masuk Pelanggan (Rina)</button>
              <button type="button" class="btn btn-sm btn-outline" data-action="demo-login" data-role="owner">Masuk Pemilik (Budi)</button>
              <button type="button" class="btn btn-sm btn-outline" data-action="demo-login" data-role="admin">Masuk Admin</button>
            </div>
            <span style="font-size:0.8rem;color:var(--on-hero-sub);">Kata sandi akun demo: <code>password123</code> &bull; PIN Kasir: <code>1234</code></span>
          </div>
        </div>

        <div class="paper-panel stack-md">
          <div class="tab-strip">
            <button type="button" class="tab-pill ${mode === 'login' ? 'is-active' : ''}" data-action="auth-switch" data-mode="login">Masuk</button>
            <button type="button" class="tab-pill ${mode === 'register' ? 'is-active' : ''}" data-action="auth-switch" data-mode="register">Daftar</button>
          </div>

          ${
            hasGuestCart
              ? `<div class="notice-banner is-cobalt">
                  ${ICONS.cart}
                  <span>Keranjang dari <strong>${escapeHtml(state.cart.storeName)}</strong> (${state.cart.items.reduce((s, i) => s + i.qty, 0)} item) akan otomatis kembali ke Checkout setelah kamu masuk atau mendaftar.</span>
                </div>`
              : ''
          }

          ${
            mode === 'login'
              ? `
                <form id="login-form" class="stack-md" data-redirect="${escapeHtml(redirectTo)}">
                  <div class="field">
                    <label class="field-label" for="login-wa">Nomor WhatsApp</label>
                    <input id="login-wa" name="noWa" type="tel" class="input" placeholder="081300000001" required />
                    <span class="field-hint">Otomatis dinormalisasi ke format 62…</span>
                  </div>
                  <div class="field">
                    <label class="field-label" for="login-pass">Kata sandi</label>
                    <input id="login-pass" name="password" type="password" class="input" placeholder="Minimal 8 karakter" required minlength="8" />
                  </div>
                  <button type="submit" class="btn btn-lg btn-primary btn-block ${isSubmitting ? 'is-loading' : ''}" ${isSubmitting ? 'disabled' : ''}>
                    ${isSubmitting ? '<span class="spinner-dot"></span> Memproses…' : 'Masuk ke FINDINEER'}
                  </button>
                  <p class="text-muted" style="font-size:0.88rem;text-align:center;">
                    Belum punya akun? <a href="#/register" class="text-cobalt" style="font-weight:700;">Daftar sekarang</a>
                  </p>
                </form>
              `
              : `
                <form id="register-form" class="stack-md" data-redirect="${escapeHtml(redirectTo)}">
                  <div class="field">
                    <label class="field-label" for="reg-nama">Nama lengkap</label>
                    <input id="reg-nama" name="nama" type="text" class="input" placeholder="Rina Anggraini" required />
                  </div>
                  <div class="field">
                    <label class="field-label" for="reg-wa">Nomor WhatsApp</label>
                    <input id="reg-wa" name="noWa" type="tel" class="input" placeholder="0812 3456 7890" required />
                  </div>
                  <div class="field">
                    <label class="field-label" for="reg-pass">Kata sandi</label>
                    <input id="reg-pass" name="password" type="password" class="input" placeholder="Minimal 8 karakter" required minlength="8" />
                  </div>
                  <div class="field">
                    <span class="field-label">Daftar sebagai</span>
                    <div class="row-wrap">
                      <label class="chip ${defaultRole === 'customer' ? 'is-active' : ''}" style="flex:1;justify-content:center;">
                        <input type="radio" name="role" value="customer" ${defaultRole === 'customer' ? 'checked' : ''} style="display:none;" data-action="reg-role-radio" />
                        Pelanggan
                      </label>
                      <label class="chip ${defaultRole === 'owner' ? 'is-active' : ''}" style="flex:1;justify-content:center;">
                        <input type="radio" name="role" value="owner" ${defaultRole === 'owner' ? 'checked' : ''} style="display:none;" data-action="reg-role-radio" />
                        Pemilik UMKM
                      </label>
                    </div>
                  </div>
                  <label class="checkbox-row">
                    <input type="checkbox" name="consent" checked required />
                    <span>Nomor WhatsApp dipakai untuk notifikasi status pesanan dan kontak dari kedai.</span>
                  </label>
                  <div class="paper-well" style="font-size:0.84rem;">
                    <strong>Catatan Pemilik UMKM:</strong> Setelah buat akun, pemilik langsung melanjutkan ke langkah 2: mengisi <em>Profil Toko</em> (logo, alamat, link Google Maps, deskripsi).
                  </div>
                  <button type="submit" class="btn btn-lg btn-primary btn-block ${isSubmitting ? 'is-loading' : ''}" ${isSubmitting ? 'disabled' : ''}>
                    ${isSubmitting ? '<span class="spinner-dot"></span> Membuat akun…' : 'Buat Akun'}
                  </button>
                </form>
              `
          }
        </div>
      </div>
    </div>
  `;

  return renderPublicShell(mode === 'login' ? '/login' : '/register', html);
}
