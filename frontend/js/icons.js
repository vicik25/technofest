/**
 * icons.js — Structural SVG UI icons for FINDINEER.
 */

const BASE = 'fill="none" stroke="currentColor" stroke-width="1.85" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"';

export const ICONS = {
  brand: `<svg width="20" height="20" viewBox="0 0 24 24" ${BASE}><path d="M4 10h16v9a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2v-9Z"/><path d="M3 10l2-5h14l2 5"/><path d="M9 14h6"/><path d="M9 21v-4h6v4"/></svg>`,
  search: `<svg width="18" height="18" viewBox="0 0 24 24" ${BASE}><circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/></svg>`,
  cart: `<svg width="18" height="18" viewBox="0 0 24 24" ${BASE}><path d="M6 7h12l-1 13H7L6 7Z"/><path d="M9 7V6a3 3 0 0 1 6 0v1"/></svg>`,
  bell: `<svg width="18" height="18" viewBox="0 0 24 24" ${BASE}><path d="M6 8a6 6 0 1 1 12 0c0 7 3 8 3 8H3s3-1 3-8"/><path d="M10.3 20a1.94 1.94 0 0 0 3.4 0"/></svg>`,
  mapPin: `<svg width="16" height="16" viewBox="0 0 24 24" ${BASE}><path d="M12 21s-6-5.4-6-11a6 6 0 1 1 12 0c0 5.6-6 11-6 11Z"/><circle cx="12" cy="10" r="2.2"/></svg>`,
  share: `<svg width="16" height="16" viewBox="0 0 24 24" ${BASE}><circle cx="18" cy="5" r="2.5"/><circle cx="6" cy="12" r="2.5"/><circle cx="18" cy="19" r="2.5"/><path d="m8.3 10.8 7.4-4.6M8.3 13.2l7.4 4.6"/></svg>`,
  qr: `<svg width="16" height="16" viewBox="0 0 24 24" ${BASE}><rect x="3" y="3" width="7" height="7" rx="1"/><rect x="14" y="3" width="7" height="7" rx="1"/><rect x="3" y="14" width="7" height="7" rx="1"/><path d="M14 14h3v3h-3zM18 18h3v3h-3zM14 20h2M20 14v2"/></svg>`,
  dineIn: `<svg width="22" height="22" viewBox="0 0 24 24" ${BASE}><path d="M4 11h16"/><path d="M6 11v8M18 11v8"/><path d="M9 7h6"/><path d="M3 15h3v4M21 15h-3v4"/></svg>`,
  takeAway: `<svg width="22" height="22" viewBox="0 0 24 24" ${BASE}><path d="M6 8h12l1 12H5L6 8Z"/><path d="M9 8V6a3 3 0 0 1 6 0v2"/></svg>`,
  preOrder: `<svg width="22" height="22" viewBox="0 0 24 24" ${BASE}><circle cx="12" cy="13" r="8"/><path d="M12 9v4l2.5 2.5"/><path d="M9 3h6"/></svg>`,
  home: `<svg width="18" height="18" viewBox="0 0 24 24" ${BASE}><path d="M3 10.5 12 3l9 7.5"/><path d="M5 9.5V20h14V9.5"/></svg>`,
  store: `<svg width="18" height="18" viewBox="0 0 24 24" ${BASE}><path d="M4 10h16v10H4z"/><path d="M3 10l1.5-5h15L21 10"/><path d="M9 20v-5h6v5"/></svg>`,
  receipt: `<svg width="18" height="18" viewBox="0 0 24 24" ${BASE}><path d="M6 3h12v18l-2-1.5L14 21l-2-1.5L10 21l-2-1.5L6 21V3Z"/><path d="M9 8h6M9 12h6M9 16h4"/></svg>`,
  user: `<svg width="18" height="18" viewBox="0 0 24 24" ${BASE}><circle cx="12" cy="8" r="4"/><path d="M5 20a7 7 0 0 1 14 0"/></svg>`,
  starFilled: `<svg width="13" height="13" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="m12 2.5 2.9 5.9 6.5.9-4.7 4.6 1.1 6.5L12 17.3l-5.8 3.1 1.1-6.5-4.7-4.6 6.5-.9L12 2.5Z"/></svg>`,
  starEmpty: `<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="m12 2.5 2.9 5.9 6.5.9-4.7 4.6 1.1 6.5L12 17.3l-5.8 3.1 1.1-6.5-4.7-4.6 6.5-.9L12 2.5Z"/></svg>`,
  check: `<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m5 12 5 5L20 7"/></svg>`,
  menu: `<svg width="20" height="20" viewBox="0 0 24 24" ${BASE}><path d="M4 6h16M4 12h16M4 18h16"/></svg>`,
  apps: `<svg width="18" height="18" viewBox="0 0 24 24" ${BASE}><rect x="3" y="3" width="7" height="7" rx="1.5"/><rect x="14" y="3" width="7" height="7" rx="1.5"/><rect x="3" y="14" width="7" height="7" rx="1.5"/><rect x="14" y="14" width="7" height="7" rx="1.5"/></svg>`,
  arrowRight: `<svg width="16" height="16" viewBox="0 0 24 24" ${BASE}><path d="M5 12h14"/><path d="m13 6 6 6-6 6"/></svg>`,
  upload: `<svg width="16" height="16" viewBox="0 0 24 24" ${BASE}><path d="M12 16V4"/><path d="m7 9 5-5 5 5"/><path d="M4 20h16"/></svg>`,
  copy: `<svg width="15" height="15" viewBox="0 0 24 24" ${BASE}><rect x="9" y="9" width="11" height="11" rx="2"/><path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"/></svg>`,
  whatsapp: `<svg width="15" height="15" viewBox="0 0 24 24" ${BASE}><path d="M21 11.5a8.5 8.5 0 0 1-12.7 7.4L3 20l1.2-5A8.5 8.5 0 1 1 21 11.5Z"/></svg>`,
  lock: `<svg width="16" height="16" viewBox="0 0 24 24" ${BASE}><rect x="5" y="11" width="14" height="10" rx="2"/><path d="M8 11V7a4 4 0 0 1 8 0v4"/></svg>`,
  chart: `<svg width="18" height="18" viewBox="0 0 24 24" ${BASE}><path d="M4 20h16"/><path d="M7 16v-5M12 16V7M17 16v-8"/></svg>`,
  sliders: `<svg width="18" height="18" viewBox="0 0 24 24" ${BASE}><path d="M4 21v-7M4 10V3M12 21v-9M12 8V3M20 21v-5M20 12V3M2 14h4M10 8h4M18 16h4"/></svg>`,
  settings: `<svg width="18" height="18" viewBox="0 0 24 24" ${BASE}><circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 1 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 1 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 1 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9c.26.6.77 1 1.51 1H21a2 2 0 1 1 0 4h-.09c-.74 0-1.25.4-1.51 1Z"/></svg>`,
  cashier: `<svg width="18" height="18" viewBox="0 0 24 24" ${BASE}><rect x="3" y="11" width="18" height="10" rx="2"/><path d="M7 11V5h10v6"/><path d="M7 15h2M11 15h2M15 15h2"/></svg>`,
  box: `<svg width="18" height="18" viewBox="0 0 24 24" ${BASE}><path d="M4 7l8-4 8 4v10l-8 4-8-4V7Z"/><path d="m4 7 8 4 8-4M12 11v10"/></svg>`,
  shield: `<svg width="18" height="18" viewBox="0 0 24 24" ${BASE}><path d="M12 3 4 6v6c0 5 3.4 8.3 8 9 4.6-.7 8-4 8-9V6l-8-3Z"/></svg>`,
  imageSlot: `<svg width="24" height="24" viewBox="0 0 24 24" ${BASE}><rect x="3" y="4" width="18" height="16" rx="2"/><circle cx="8.5" cy="9.5" r="1.5"/><path d="m21 16-5-5-6 6-2-2-5 5"/></svg>`,
  trash: `<svg width="15" height="15" viewBox="0 0 24 24" ${BASE}><path d="M3 6h18"/><path d="M8 6V4h8v2"/><path d="M19 6l-1 14H6L5 6"/></svg>`,
  eye: `<svg width="15" height="15" viewBox="0 0 24 24" ${BASE}><path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7-10-7-10-7Z"/><circle cx="12" cy="12" r="3"/></svg>`,
  refresh: `<svg width="15" height="15" viewBox="0 0 24 24" ${BASE}><path d="M21 12a9 9 0 1 1-2.64-6.36"/><path d="M21 3v6h-6"/></svg>`,
  trendUp: `<svg width="16" height="16" viewBox="0 0 24 24" ${BASE}><path d="m3 17 6-6 4 4 8-8"/><path d="M14 7h7v7"/></svg>`,
  heart: `<svg width="16" height="16" viewBox="0 0 24 24" ${BASE}><path d="M12 20.5s-7-4.5-9-9.2A5.2 5.2 0 0 1 12 6.8a5.2 5.2 0 0 1 9 4.5c-2 4.7-9 9.2-9 9.2Z"/></svg>`,
  heartFilled: `<svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor" stroke="currentColor" stroke-width="1.5" stroke-linejoin="round" aria-hidden="true"><path d="M12 20.5s-7-4.5-9-9.2A5.2 5.2 0 0 1 12 6.8a5.2 5.2 0 0 1 9 4.5c-2 4.7-9 9.2-9 9.2Z"/></svg>`,
  sun: `<svg width="17" height="17" viewBox="0 0 24 24" ${BASE}><circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2m-7.07-15.07 1.41 1.41m11.32 11.32 1.41 1.41M2 12h2m16 0h2M4.93 19.07l1.41-1.41m11.32-11.32 1.41-1.41"/></svg>`,
  moon: `<svg width="17" height="17" viewBox="0 0 24 24" ${BASE}><path d="M12 3a6 6 0 0 0 9 9 9 9 0 1 1-9-9Z"/></svg>`,
};

export function renderStars(rating = 0, darkBg = false) {
  const rounded = Math.round(Number(rating) || 0);
  let out = '';
  for (let i = 1; i <= 5; i++) {
    if (i <= rounded) {
      out += `<span style="color:${darkBg ? '#F5C94D' : '#C9820B'};display:inline-flex">${ICONS.starFilled}</span>`;
    } else {
      out += `<span style="color:${darkBg ? 'rgba(255,243,223,0.45)' : '#B9AD9C'};display:inline-flex">${ICONS.starEmpty}</span>`;
    }
  }
  return out;
}
