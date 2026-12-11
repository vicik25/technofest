/**
 * utils.js — Pure helpers (formatting, WA normalization, Maps validation,
 * opening hours check in Asia/Jakarta, image resizing < 2MB, audio chime).
 * Mirrors backend/api/helpers.js rules.
 */

export const ALLOWED_IMAGE_TYPES = ['image/jpeg', 'image/png', 'image/webp'];
export const MAX_IMAGE_BYTES = 2 * 1024 * 1024; // 2 MB

export const CATEGORY_LABELS = {
  makanan_berat: 'Makanan berat',
  kopi_minuman: 'Kopi & minuman',
  jajanan_kue: 'Jajanan & kue',
};

export const CATEGORY_CARD_CODES = {
  makanan_berat: 'MAIN',
  kopi_minuman: 'MINUMAN',
  jajanan_kue: 'JAJANAN',
};

export const SERVICE_MODE_LABELS = {
  dine_in: 'Dine-in',
  take_away: 'Take away',
  pre_order: 'Pre-order',
};

export const ORDER_STATUS_LABELS = {
  placed: 'Masuk',
  confirmed: 'Dikonfirmasi',
  preparing: 'Diproses',
  ready: 'Siap diambil',
  completed: 'Selesai',
  rejected: 'Ditolak',
  cancelled: 'Dibatalkan',
};

export const PAYMENT_STATUS_LABELS = {
  unpaid: 'Belum bayar',
  waiting_confirmation: 'Menunggu konfirmasi',
  paid: 'Lunas',
  failed: 'Bukti ditolak',
  expired: 'Kedaluwarsa',
};

export const PAYMENT_METHOD_LABELS = {
  tunai: 'Tunai di kasir',
  qris: 'QRIS',
  transfer: 'Transfer bank',
};

export function escapeHtml(str) {
  return String(str ?? '')
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;');
}

export function slugify(text) {
  return String(text || '')
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9\s-]/g, '')
    .replace(/\s+/g, '-')
    .replace(/-+/g, '-')
    .replace(/^-|-$/g, '') || 'toko-kuliner';
}

export function getInitials(name) {
  const words = String(name || 'FK').trim().split(/\s+/).filter(Boolean);
  if (words.length === 1) return words[0].slice(0, 2).toUpperCase();
  return (words[0][0] + words[1][0]).toUpperCase();
}

export function formatRupiah(amount) {
  const n = Math.round(Number(amount) || 0);
  const abs = Math.abs(n).toLocaleString('id-ID');
  return n < 0 ? `-Rp${abs}` : `Rp${abs}`;
}

export function formatShortRupiah(amount) {
  const n = Number(amount) || 0;
  if (Math.abs(n) >= 1_000_000) {
    return `Rp${(n / 1_000_000).toFixed(1).replace('.', ',')} jt`;
  }
  if (Math.abs(n) >= 1_000) {
    return `Rp${Math.round(n / 1_000)}rb`;
  }
  return formatRupiah(n);
}

export function formatDateTimeId(iso) {
  if (!iso) return '-';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '-';
  return new Intl.DateTimeFormat('id-ID', {
    day: '2-digit',
    month: 'short',
    hour: '2-digit',
    minute: '2-digit',
    timeZone: 'Asia/Jakarta',
  }).format(d);
}

export function formatTimeOnly(iso) {
  if (!iso) return '';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  return new Intl.DateTimeFormat('id-ID', {
    hour: '2-digit',
    minute: '2-digit',
    timeZone: 'Asia/Jakarta',
  }).format(d);
}

export function todayDateStr() {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Jakarta',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(new Date());
  return parts;
}

/**
 * Normalizes Indonesian WhatsApp numbers into 62... format (mirrors backend/api/helpers.js).
 */
export function normalizeWaNumber(raw) {
  if (typeof raw !== 'string') {
    throw new Error('Nomor WhatsApp wajib diisi.');
  }
  let digits = raw.replace(/[^0-9]/g, '');
  if (!digits) {
    throw new Error('Nomor WhatsApp tidak boleh kosong.');
  }
  if (digits.startsWith('620')) {
    digits = '62' + digits.slice(3);
  } else if (digits.startsWith('0')) {
    digits = '62' + digits.slice(1);
  } else if (digits.startsWith('8')) {
    digits = '62' + digits;
  }
  if (!/^62[0-9]{8,13}$/.test(digits)) {
    throw new Error('Format nomor WhatsApp tidak valid (contoh: 081234567890).');
  }
  return digits;
}

/**
 * Validates Google Maps HTTPS links per Doc 4.2 & 02_tables.sql.
 */
export function isValidGoogleMapsUrl(url) {
  if (typeof url !== 'string') return false;
  const trimmed = url.trim();
  if (!trimmed.startsWith('https://')) return false;
  try {
    const parsed = new URL(trimmed);
    const host = parsed.hostname.toLowerCase();
    if (host === 'maps.app.goo.gl' || host === 'maps.google.com') return true;
    if ((host === 'google.com' || host === 'www.google.com') && parsed.pathname.startsWith('/maps')) return true;
    if (host === 'goo.gl' && parsed.pathname.startsWith('/maps')) return true;
    return false;
  } catch {
    return false;
  }
}

/**
 * Checks whether a store is open at the given time in Asia/Jakarta (mirrors backend/api/helpers.js).
 */
export function isStoreOpenNow(jamBuka, atDate = new Date()) {
  if (!jamBuka || typeof jamBuka !== 'object') return false;
  const parts = new Intl.DateTimeFormat('en-US', {
    timeZone: 'Asia/Jakarta',
    weekday: 'short',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  }).formatToParts(atDate);
  const map = Object.fromEntries(parts.map((p) => [p.type, p.value]));
  const dowMap = { Sun: '0', Mon: '1', Tue: '2', Wed: '3', Thu: '4', Fri: '5', Sat: '6' };
  const dayKey = dowMap[map.weekday];
  const dayCfg = jamBuka[dayKey];
  if (!dayCfg || dayCfg.closed || !dayCfg.open || !dayCfg.close) return false;
  const cur = `${map.hour === '24' ? '00' : map.hour}:${map.minute}`;
  if (dayCfg.open <= dayCfg.close) {
    return cur >= dayCfg.open && cur <= dayCfg.close;
  }
  return cur >= dayCfg.open || cur <= dayCfg.close;
}

export function getTodayHoursLabel(jamBuka) {
  if (!jamBuka) return '09.00–21.00';
  const parts = new Intl.DateTimeFormat('en-US', {
    timeZone: 'Asia/Jakarta',
    weekday: 'short',
  }).formatToParts(new Date());
  const wk = parts.find((p) => p.type === 'weekday')?.value || 'Mon';
  const dowMap = { Sun: '0', Mon: '1', Tue: '2', Wed: '3', Thu: '4', Fri: '5', Sat: '6' };
  const cfg = jamBuka[dowMap[wk]];
  if (!cfg || cfg.closed) return 'Tutup hari ini';
  return `${cfg.open.replace(':', '.')}–${cfg.close.replace(':', '.')}`;
}

/**
 * Client-side image validation + canvas resize (max 800px width, < 2MB) per Doc 4.2, 4.8, 4.10, 4.12.
 */
export async function processImageUpload(file, { maxWidth = 800, quality = 0.84 } = {}) {
  if (!file) throw new Error('Pilih file gambar terlebih dahulu.');
  if (!ALLOWED_IMAGE_TYPES.includes(file.type)) {
    throw new Error('Format gambar harus JPG, PNG, atau WebP.');
  }
  if (file.size > MAX_IMAGE_BYTES * 3) {
    throw new Error('Ukuran file terlalu besar untuk diproses (maks. 6 MB sebelum kompresi).');
  }

  const dataUrl = await new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result);
    reader.onerror = () => reject(new Error('Gagal membaca file gambar.'));
    reader.readAsDataURL(file);
  });

  const img = await new Promise((resolve, reject) => {
    const el = new Image();
    el.onload = () => resolve(el);
    el.onerror = () => reject(new Error('File bukan gambar yang valid.'));
    el.src = dataUrl;
  });

  const scale = img.width > maxWidth ? maxWidth / img.width : 1;
  const w = Math.max(1, Math.round(img.width * scale));
  const h = Math.max(1, Math.round(img.height * scale));
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');
  ctx.drawImage(img, 0, 0, w, h);

  const outMime = file.type === 'image/png' ? 'image/png' : 'image/jpeg';
  const compressed = canvas.toDataURL(outMime, quality);
  // Rough byte check (~75% of base64 length)
  const approxBytes = Math.round((compressed.length * 3) / 4);
  if (approxBytes > MAX_IMAGE_BYTES) {
    const tighter = canvas.toDataURL('image/jpeg', 0.72);
    return tighter;
  }
  return compressed;
}

export function buildWhatsAppLink(noWa, text = '') {
  let clean = String(noWa || '').replace(/[^0-9]/g, '');
  if (clean.startsWith('0')) clean = '62' + clean.slice(1);
  return `https://wa.me/${clean}?text=${encodeURIComponent(text)}`;
}

/**
 * Resolves relative asset filenames stored in DB (e.g. 'dish-showcase.svg', 'brand-mark.svg')
 * or validates http/https/data URLs so broken image icons never appear.
 */
export function resolveMediaUrl(rawUrl) {
  const val = String(rawUrl || '').trim();
  if (!val) return '';
  if (val === 'dish-showcase.svg') return './assets/images/dish-showcase.svg';
  if (val === 'brand-mark.svg') return './assets/icons/brand-mark.svg';
  if (val.startsWith('data:image/') || val.startsWith('https://') || val.startsWith('http://') || val.startsWith('./') || val.startsWith('/')) {
    return val;
  }
  return '';
}

export function dataUrlToFile(dataUrl, baseName = 'image') {
  const match = /^data:([^;,]+)?(;base64)?,(.*)$/s.exec(dataUrl || '');
  if (!match) throw new Error('Format gambar tidak dikenali.');
  const mime = match[1] || 'image/jpeg';
  const payload = match[3] || '';
  const raw = match[2] ? atob(payload) : decodeURIComponent(payload);
  const bytes = new Uint8Array(raw.length);
  for (let i = 0; i < raw.length; i++) bytes[i] = raw.charCodeAt(i);
  const ext = { 'image/jpeg': 'jpg', 'image/png': 'png', 'image/webp': 'webp' }[mime] || 'jpg';
  return new File([bytes], `${baseName}.${ext}`, { type: mime });
}

export function playNotificationChime() {
  try {
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(660, ctx.currentTime);
    osc.frequency.exponentialRampToValueAtTime(880, ctx.currentTime + 0.14);
    gain.gain.setValueAtTime(0.08, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.28);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + 0.29);
  } catch {
    // Audio playback may require prior user gesture
  }
}
