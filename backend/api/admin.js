/**
 * admin.js - modul admin platform
 * Verifikasi toko Public, moderasi ulasan, dan pengelolaan foodcourt.
 */
import { supabase } from '../supabaseClient.js';
import { getSession } from './auth.js';
import { migrationHint } from './helpers.js';

async function requireAdmin() {
  const session = await getSession();
  if (!session?.user) throw new Error('Silakan masuk sebagai admin.');

  const { data, error } = await supabase
    .from('profiles')
    .select('role')
    .eq('id', session.user.id)
    .single();

  if (error) throw error;
  if (data?.role !== 'admin') throw new Error('Halaman ini khusus admin platform.');
  return session.user;
}

/** Semua toko + pemiliknya (admin melihat pending, approved, dan rejected). */
export async function fetchAdminStores() {
  await requireAdmin();

  const { data: stores, error } = await supabase
    .from('stores')
    .select('*')
    .order('created_at', { ascending: false });

  if (error) throw error;

  const { data: profiles, error: profileErr } = await supabase
    .from('profiles')
    .select('id, nama, no_wa, role');

  if (profileErr) throw profileErr;

  const owners = new Map((profiles || []).map((p) => [p.id, p]));
  return (stores || []).map((store) => ({
    ...store,
    owner: owners.get(store.owner_id) || null,
    pemilik_nama: owners.get(store.owner_id)?.nama || null,
    pemilik_no_wa: owners.get(store.owner_id)?.no_wa || null,
  }));
}

/** Semua ulasan (termasuk yang disembunyikan) untuk moderasi. */
export async function fetchAdminReviews() {
  await requireAdmin();

  const { data, error } = await supabase
    .from('reviews')
    .select('*, stores(id, nama, slug), customer:profiles!reviews_customer_id_fkey(nama)')
    .order('created_at', { ascending: false });

  if (error) throw error;
  return (data || []).map((review) => ({
    ...review,
    nama_pelanggan: review.customer?.nama || review.nama_pelanggan || 'Pelanggan',
  }));
}

/** Profil semua pengguna untuk tabel admin. */
export async function fetchAdminProfiles() {
  await requireAdmin();

  const { data, error } = await supabase
    .from('profiles')
    .select('id, nama, no_wa, role, created_at')
    .order('created_at', { ascending: true });

  if (error) throw error;
  return data || [];
}

export async function adminVerifyStore(storeId, decision, alasan = '') {
  await requireAdmin();

  const { data, error } = await supabase.rpc('admin_verify_store', {
    p_store_id: storeId,
    p_decision: decision,
    p_alasan: alasan,
  });

  if (error) throw migrationHint(error, 'Verifikasi toko');
  return data;
}

export async function adminToggleReview(reviewId) {
  await requireAdmin();

  const { data, error } = await supabase.rpc('admin_toggle_review', {
    p_review_id: reviewId,
  });

  if (error) throw migrationHint(error, 'Moderasi ulasan');
  return data;
}

export async function adminSaveVenue(venueInput) {
  await requireAdmin();

  const { data, error } = await supabase.rpc('admin_save_venue', {
    p_venue: venueInput,
  });

  if (error) throw migrationHint(error, 'Pengaturan foodcourt');
  return data;
}

/** Statistik ringkas untuk header dashboard admin. */
export async function fetchAdminSummary() {
  const [stores, reviews] = await Promise.all([fetchAdminStores(), fetchAdminReviews()]);
  return {
    total_stores: stores.length,
    pending_stores: stores.filter((s) => s.mode_toko === 'public' && s.status_verifikasi === 'pending').length,
    total_reviews: reviews.length,
    hidden_reviews: reviews.filter((r) => r.disembunyikan).length,
  };
}
