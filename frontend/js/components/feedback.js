/**
 * components/feedback.js — Loading skeletons matching target page structures,
 * empty/error recovery states, and honest media uploaders.
 */

import { ICONS } from '../icons.js';
import { escapeHtml, resolveMediaUrl } from '../utils.js';

export function renderSkeletonCards(count = 3) {
  return `
    <div class="collectible-grid" aria-busy="true" aria-label="Memuat daftar kedai">
      ${Array.from({ length: count })
        .map(
          () => `
        <div class="paper-panel stack-sm">
          <div class="skeleton" style="height:140px;"></div>
          <div class="skeleton skeleton-line"></div>
          <div class="skeleton skeleton-line is-short"></div>
        </div>
      `
        )
        .join('')}
    </div>
  `;
}

export function renderSkeletonKpis(count = 4) {
  return `
    <div class="kpi-grid-4" aria-busy="true">
      ${Array.from({ length: count })
        .map(
          () => `
        <div class="kpi-card">
          <div class="skeleton skeleton-line is-short"></div>
          <div class="skeleton" style="height:28px;width:72%;"></div>
        </div>
      `
        )
        .join('')}
    </div>
  `;
}

export function renderBootSkeleton() {
  return `
    <div class="public-shell" aria-busy="true" aria-label="Memuat FINDINEER">
      <header class="site-header">
        <div class="container site-header-inner">
          <div class="row-wrap" style="gap:10px;">
            <span class="brand-mark brand-mark-image"><img src="./assets/images/brand-logo.png" alt="" /></span>
            <strong class="font-display">FINDINEER</strong>
          </div>
          <div class="row-wrap" style="gap:10px;">
            <div class="skeleton" style="width:76px;height:32px;border-radius:8px;"></div>
            <div class="skeleton" style="width:84px;height:32px;border-radius:8px;"></div>
          </div>
        </div>
      </header>
      <div class="skeleton-hero-band">
        <div class="container">
          <div class="hero-red-grid">
            <div class="stack-md">
              <div class="skeleton skeleton-line" style="width:140px;height:20px;opacity:0.3;"></div>
              <div class="skeleton" style="width:88%;height:48px;opacity:0.25;"></div>
              <div class="skeleton skeleton-line" style="width:72%;opacity:0.25;"></div>
              <div class="row-wrap">
                <div class="skeleton" style="width:150px;height:44px;border-radius:12px;opacity:0.3;"></div>
                <div class="skeleton" style="width:130px;height:44px;border-radius:12px;opacity:0.2;"></div>
              </div>
            </div>
            <div class="skeleton" style="height:280px;border-radius:20px;opacity:0.22;"></div>
          </div>
        </div>
      </div>
      <div class="container page-section stack-lg">
        ${renderSkeletonCards(3)}
      </div>
    </div>
  `;
}

export function renderMarketplaceSkeleton() {
  return `
    <div class="public-shell" aria-busy="true" aria-label="Memuat daftar kedai">
      <header class="site-header">
        <div class="container site-header-inner">
          <span class="brand-link"><span class="brand-mark brand-mark-image"><img src="./assets/images/brand-logo.png" alt="" /></span><span>FINDINEER</span></span>
          <div class="skeleton" style="width:120px;height:32px;border-radius:8px;"></div>
        </div>
      </header>
      <div class="container page-section stack-lg">
        <div class="paper-panel stack-md">
          <div class="skeleton skeleton-line is-short"></div>
          <div class="skeleton" style="height:44px;"></div>
          <div class="row-wrap">
            <div class="skeleton" style="width:84px;height:32px;border-radius:99px;"></div>
            <div class="skeleton" style="width:110px;height:32px;border-radius:99px;"></div>
            <div class="skeleton" style="width:110px;height:32px;border-radius:99px;"></div>
          </div>
        </div>
        ${renderSkeletonCards(6)}
      </div>
    </div>
  `;
}

export function renderStoreDetailSkeleton() {
  return `
    <div class="public-shell" aria-busy="true" aria-label="Memuat toko">
      <header class="site-header">
        <div class="container site-header-inner">
          <span class="brand-link"><span class="brand-mark brand-mark-image"><img src="./assets/images/brand-logo.png" alt="" /></span><span>FINDINEER</span></span>
        </div>
      </header>
      <div class="container page-section stack-lg">
        <div class="storefront-hero">
          <div class="skeleton" style="height:184px;border-radius:0;"></div>
          <div class="storefront-body">
            <div class="skeleton skeleton-line" style="width:260px;height:26px;"></div>
            <div class="skeleton skeleton-line is-short"></div>
          </div>
        </div>
        <div class="store-split">
          ${renderSkeletonCards(4)}
          <div class="paper-panel stack-sm">
            <div class="skeleton skeleton-line is-short"></div>
            <div class="skeleton" style="height:110px;"></div>
          </div>
        </div>
      </div>
    </div>
  `;
}

export function renderMerchantRouteSkeleton(targetPath = '/owner/dashboard') {
  let innerSkeleton = '';
  if (targetPath === '/owner/products') {
    innerSkeleton = `
      <div class="products-split">
        <div class="paper-panel stack-sm">
          <div class="skeleton" style="height:42px;"></div>
          <div class="skeleton" style="height:260px;"></div>
        </div>
        <div class="paper-panel stack-sm">
          <div class="skeleton skeleton-line is-short"></div>
          <div class="skeleton" style="height:42px;"></div>
          <div class="skeleton" style="height:42px;"></div>
          <div class="skeleton" style="height:100px;"></div>
        </div>
      </div>
    `;
  } else if (targetPath === '/owner/orders') {
    innerSkeleton = `
      <div class="kanban-board">
        ${[0, 1, 2, 3]
          .map(
            () => `
          <div class="paper-panel stack-sm">
            <div class="skeleton skeleton-line is-short"></div>
            <div class="skeleton" style="height:110px;"></div>
            <div class="skeleton" style="height:110px;"></div>
          </div>
        `
          )
          .join('')}
      </div>
    `;
  } else if (targetPath === '/owner/simulation' || targetPath === '/owner/settings') {
    innerSkeleton = `
      <div class="simulation-split">
        <div class="paper-panel stack-sm">
          <div class="skeleton skeleton-line is-short"></div>
          <div class="skeleton" style="height:300px;"></div>
        </div>
        <div class="stack-md">
          ${renderSkeletonKpis(4)}
          <div class="paper-panel"><div class="skeleton" style="height:210px;"></div></div>
        </div>
      </div>
    `;
  } else {
    innerSkeleton = `
      ${renderSkeletonKpis(targetPath === '/owner/reports' ? 5 : 4)}
      <div class="merchant-2col">
        <div class="paper-panel"><div class="skeleton" style="height:210px;"></div></div>
        <div class="paper-panel"><div class="skeleton" style="height:210px;"></div></div>
      </div>
    `;
  }

  return `
    <div class="merchant-shell" aria-busy="true" aria-label="Memuat dashboard toko">
      <aside class="merchant-sidebar">
        <div class="stack-md">
          <span class="brand-link" style="color:var(--on-rail-text);"><span class="brand-mark">${ICONS.brand}</span><span>FINDINEER</span></span>
          <div class="skeleton" style="height:56px;opacity:0.2;"></div>
          <div class="stack-sm">
            <div class="skeleton" style="height:36px;opacity:0.18;"></div>
            <div class="skeleton" style="height:36px;opacity:0.15;"></div>
            <div class="skeleton" style="height:36px;opacity:0.15;"></div>
            <div class="skeleton" style="height:36px;opacity:0.15;"></div>
          </div>
        </div>
      </aside>
      <div class="merchant-main">
        <header class="merchant-topbar">
          <div class="skeleton" style="width:180px;height:24px;"></div>
          <div class="skeleton" style="width:110px;height:32px;border-radius:8px;"></div>
        </header>
        <div class="merchant-content stack-md">
          ${innerSkeleton}
        </div>
      </div>
    </div>
  `;
}

export function renderAdminSkeleton() {
  return `
    <div class="admin-shell" aria-busy="true" aria-label="Memuat dashboard admin">
      <header class="admin-topbar">
        <div class="row-wrap"><span class="brand-mark">${ICONS.shield}</span><strong>FINDINEER &bull; Admin</strong></div>
        <div class="skeleton" style="width:120px;height:30px;opacity:0.25;"></div>
      </header>
      <main class="container page-section stack-lg">
        ${renderSkeletonKpis(4)}
        <div class="admin-split">
          <div class="paper-panel"><div class="skeleton" style="height:240px;"></div></div>
          <div class="paper-panel"><div class="skeleton" style="height:240px;"></div></div>
        </div>
      </main>
    </div>
  `;
}

export function renderPageSkeleton(targetPath = '/') {
  if (targetPath.startsWith('/owner')) return renderMerchantRouteSkeleton(targetPath);
  if (targetPath.startsWith('/admin')) return renderAdminSkeleton();
  if (targetPath.startsWith('/store/')) return renderStoreDetailSkeleton();
  if (targetPath.startsWith('/kedai') || targetPath.startsWith('/venue/')) return renderMarketplaceSkeleton();
  return `
    <div class="public-shell" aria-busy="true" aria-label="Memuat halaman">
      <header class="site-header">
        <div class="container site-header-inner">
          <span class="brand-link"><span class="brand-mark brand-mark-image"><img src="./assets/images/brand-logo.png" alt="" /></span><span>FINDINEER</span></span>
          <div class="skeleton" style="width:110px;height:32px;"></div>
        </div>
      </header>
      <div class="container page-section stack-lg">
        ${renderSkeletonKpis(4)}
        ${renderSkeletonCards(3)}
      </div>
    </div>
  `;
}

export function renderEmptyState({ title, description, ctaLabel = '', ctaHref = '', ctaAction = '', artHtml = '' }) {
  const ctaHtml = ctaLabel
    ? ctaHref
      ? `<a href="${escapeHtml(ctaHref)}" class="btn btn-primary">${escapeHtml(ctaLabel)}</a>`
      : `<button type="button" class="btn btn-primary" data-action="${escapeHtml(ctaAction)}">${escapeHtml(ctaLabel)}</button>`
    : '';

  return `
    <div class="paper-panel stack-md" style="text-align:center;padding:38px 24px;align-items:center;">
      ${artHtml ? `<div class="stage-food-float" style="max-width:190px;margin:0 auto;">${artHtml}</div>` : ''}
      <strong style="font-size:1.12rem;color:var(--ink);">${escapeHtml(title)}</strong>
      <p class="text-muted" style="max-width:48ch;margin:auto;font-size:0.92rem;">${escapeHtml(description)}</p>
      ${ctaHtml ? `<div>${ctaHtml}</div>` : ''}
    </div>
  `;
}

export function renderErrorState({ title = 'Gagal memuat data', message, retryAction = 'retry-route' }) {
  return `
    <div class="container page-section">
      <div class="notice-banner is-err" role="alert">
        <div class="stack-sm" style="flex:1;gap:6px;">
          <strong>${escapeHtml(title)}</strong>
          <span>${escapeHtml(message)}</span>
          ${retryAction ? `<div><button type="button" class="btn btn-sm btn-outline" data-action="${escapeHtml(retryAction)}">${ICONS.refresh} Coba lagi</button></div>` : ''}
        </div>
      </div>
    </div>
  `;
}

/**
 * Reusable honest upload widget for Store Logo (required) & Banner (optional) & Product Photo.
 */
export function renderMediaUploadField({
  label,
  required = false,
  currentUrl = '',
  uploadAction,
  removeAction = '',
  field = '',
  hint = 'JPG, PNG, atau WebP (maks. 2 MB)',
  isLogo = false,
  isUploading = false,
}) {
  const resolved = resolveMediaUrl(currentUrl);
  const hasMedia = Boolean(resolved);

  return `
    <div class="field">
      <span class="field-label">
        <span>${escapeHtml(label)} ${required ? '<span class="text-red">*</span>' : '(opsional)'}</span>
        ${hasMedia ? `<span class="badge badge-ok">Siap</span>` : ''}
      </span>
      <div class="upload-box ${hasMedia ? 'has-media' : ''}">
        ${
          isUploading
            ? `<div class="row-wrap" style="justify-content:center;"><span class="spinner-dot"></span><span style="font-size:0.84rem;font-weight:700;">Memproses gambar…</span></div>`
            : hasMedia
            ? `<img src="${escapeHtml(resolved)}" alt="${escapeHtml(label)}" style="${isLogo ? 'width:68px;height:68px;border-radius:10px;' : 'height:82px;width:100%;max-width:260px;border-radius:8px;'}object-fit:cover;border:1.5px solid var(--ink);" />`
            : `<div style="color:var(--ink-muted);">${isLogo ? ICONS.upload : ICONS.imageSlot}</div>`
        }
        <div class="upload-actions-row">
          <label class="btn btn-sm ${hasMedia ? 'btn-outline' : 'btn-yellow'}" style="cursor:pointer;">
            ${ICONS.upload}
            <span>${hasMedia ? 'Ganti' : 'Pilih Gambar'}</span>
            <input type="file" accept="image/jpeg,image/png,image/webp" class="sr-only" data-action="${escapeHtml(uploadAction)}" ${field ? `data-field="${escapeHtml(field)}"` : ''} />
          </label>
          ${
            hasMedia && removeAction
              ? `<button type="button" class="btn btn-sm btn-danger-outline" data-action="${escapeHtml(removeAction)}" ${field ? `data-field="${escapeHtml(field)}"` : ''}>
                  ${ICONS.trash} Hapus
                </button>`
              : ''
          }
        </div>
        <span class="field-hint">${escapeHtml(hint)}</span>
      </div>
    </div>
  `;
}
