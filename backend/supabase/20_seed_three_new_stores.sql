-- ============================================================================
-- LapakKita - 20_seed_three_new_stores.sql                       [DATA DUMMY]
-- Menambah 3 toko demo baru beserta owner, produk, HPP, info pembayaran,
-- meja (standalone), pesanan contoh, ulasan, biaya, dan notifikasi.
--
-- Toko yang ditambahkan:
--   1. Seafood Bakar Teh Nia      (public, foodcourt Pesisir Plaza, preorder, QRIS+transfer+tunai)
--   2. Dapur Nasi Liwet Bu Euis   (public, standalone + meja, QRIS+tunai)
--   3. Smoothie & Salad Hijau     (public, pujasera Alun-alun, preorder, QRIS+transfer+tunai)
--
-- Bergantung pada : 01-16 sudah dijalankan (dan 06 untuk venue/seed dasar).
-- Aman dijalankan ulang (idempotent / ON CONFLICT).
-- Password akun owner: password123 | PIN Kasir: 1234
--
-- CATATAN: Ini data demo. Jangan jalankan di lingkungan production.
-- ============================================================================

SET search_path TO public, extensions;

-- ----------------------------------------------------------------------------
-- 1. Akun owner baru (auth.users + auth.identities + profiles)
-- ----------------------------------------------------------------------------
DO $$
DECLARE
  v_users jsonb := '[
    {"id":"00000000-0000-4000-8000-000000000015","nama":"Teh Nia","no_wa":"6281200000005","role":"owner"},
    {"id":"00000000-0000-4000-8000-000000000016","nama":"Bu Euis","no_wa":"6281200000006","role":"owner"},
    {"id":"00000000-0000-4000-8000-000000000017","nama":"Raka Pratama","no_wa":"6281200000007","role":"owner"}
  ]'::jsonb;
  v_u jsonb;
  v_uid uuid;
  v_email text;
  v_pw_hash text := crypt('password123', gen_salt('bf'));
BEGIN
  FOR v_u IN SELECT * FROM jsonb_array_elements(v_users)
  LOOP
    v_uid := (v_u ->> 'id')::uuid;
    v_email := (v_u ->> 'no_wa') || '@lapakkita.app';

    INSERT INTO auth.users (
      id,
      instance_id,
      aud,
      role,
      email,
      encrypted_password,
      email_confirmed_at,
      raw_app_meta_data,
      raw_user_meta_data,
      created_at,
      updated_at,
      confirmation_token,
      email_change,
      email_change_token_new,
      recovery_token
    )
    VALUES (
      v_uid,
      '00000000-0000-0000-0000-000000000000'::uuid,
      'authenticated',
      'authenticated',
      v_email,
      v_pw_hash,
      now(),
      '{"provider":"email","providers":["email"]}'::jsonb,
      jsonb_build_object('nama', v_u ->> 'nama', 'no_wa', v_u ->> 'no_wa'),
      now(),
      now(),
      '',
      '',
      '',
      ''
    )
    ON CONFLICT (id) DO NOTHING;

    INSERT INTO auth.identities (
      id,
      user_id,
      provider_id,
      identity_data,
      provider,
      last_sign_in_at,
      created_at,
      updated_at
    )
    VALUES (
      v_uid,
      v_uid,
      v_uid::text,
      jsonb_build_object(
        'sub', v_uid::text,
        'email', v_email,
        'email_verified', true,
        'phone_verified', false
      ),
      'email',
      now(),
      now(),
      now()
    )
    ON CONFLICT DO NOTHING;

    INSERT INTO public.profiles (id, nama, no_wa, role)
    VALUES (v_uid, v_u ->> 'nama', v_u ->> 'no_wa', v_u ->> 'role')
    ON CONFLICT (id) DO UPDATE
    SET
      nama = EXCLUDED.nama,
      no_wa = EXCLUDED.no_wa,
      role = EXCLUDED.role;
  END LOOP;
END;
$$;

-- ----------------------------------------------------------------------------
-- 1b. Venue tambahan (Pujasera Alun-alun) jika belum ada
--     (Seed 06 hanya membuat Foodcourt Pesisir Plaza; frontend demo juga punya venue ini)
-- ----------------------------------------------------------------------------
INSERT INTO public.venues (id, nama, slug, alamat, area, maps_url, logo_url, foto_url, created_by)
VALUES (
  '10000000-0000-4000-8000-000000000002'::uuid,
  'Pujasera Alun-alun',
  'pujasera-alun-alun',
  'Jl. Alun-alun Timur No. 8, Kec. Singaparna',
  'Singaparna',
  'https://maps.app.goo.gl/alunalun',
  'https://placehold.co/200x200/1e293b/ffffff?text=PA',
  NULL,
  '00000000-0000-4000-8000-000000000001'::uuid
)
ON CONFLICT (id) DO NOTHING;

-- ----------------------------------------------------------------------------
-- 2. Toko baru
-- ----------------------------------------------------------------------------
INSERT INTO public.stores (
  id, owner_id, venue_id, slug, nama, kategori, deskripsi, alamat, area,
  maps_url, logo_url, foto_url, mode_toko, status_verifikasi,
  verified_by, verified_at, pakai_nomor_meja, durasi_meja_menit,
  metode_aktif, metode_bayar_aktif, preorder_min_jam, rating_avg, rating_count
)
VALUES
  (
    '20000000-0000-4000-8000-000000000014'::uuid,
    '00000000-0000-4000-8000-000000000015'::uuid,
    '10000000-0000-4000-8000-000000000001'::uuid, -- Foodcourt Pesisir Plaza
    'seafood-bakar-teh-nia',
    'Seafood Bakar Teh Nia',
    'makanan_berat',
    'Ikan bakar, cumi saus padang, dan paket seafood segar khas pesisir. Mendukung pre-order untuk acara.',
    'Stand A1, Foodcourt Pesisir Plaza, Cipatujah',
    'Cipatujah',
    'https://maps.app.goo.gl/seafoodtehnia',
    'https://images.unsplash.com/photo-1600175074394-f2f4c500f7ea?auto=format&fit=crop&w=400&h=400&q=80',
    'https://images.unsplash.com/photo-1600175074394-f2f4c500f7ea?auto=format&fit=crop&w=1200&h=600&q=80',
    'public',
    'approved',
    '00000000-0000-4000-8000-000000000001'::uuid,
    now(),
    false,
    90,
    '{"take_away": true, "dine_in": true, "pre_order": true, "bayar_kasir": true}'::jsonb,
    '{"tunai": true, "qris": true, "transfer": true}'::jsonb,
    3,
    4.70,
    18
  ),
  (
    '20000000-0000-4000-8000-000000000015'::uuid,
    '00000000-0000-4000-8000-000000000016'::uuid,
    NULL, -- standalone
    'dapur-nasi-liwet-bu-euis',
    'Dapur Nasi Liwet Bu Euis',
    'makanan_berat',
    'Nasi liwet kastrol, ayam goreng serundeng, dan lauk rumahan hangat. Tersedia meja makan (standalone).',
    'Jl. Raya Singaparna No. 45, Singaparna',
    'Singaparna',
    'https://maps.app.goo.gl/nasiliwetbueuis',
    'https://images.unsplash.com/photo-1642653585455-d0be84e20271?auto=format&fit=crop&w=400&h=400&q=80',
    'https://images.unsplash.com/photo-1642653585455-d0be84e20271?auto=format&fit=crop&w=1200&h=600&q=80',
    'public',
    'approved',
    '00000000-0000-4000-8000-000000000001'::uuid,
    now(),
    true,
    75,
    '{"take_away": true, "dine_in": true, "pre_order": false, "bayar_kasir": true}'::jsonb,
    '{"tunai": true, "qris": true, "transfer": false}'::jsonb,
    24,
    4.80,
    34
  ),
  (
    '20000000-0000-4000-8000-000000000016'::uuid,
    '00000000-0000-4000-8000-000000000017'::uuid,
    '10000000-0000-4000-8000-000000000002'::uuid, -- Pujasera Alun-alun
    'smoothie-salad-hijau',
    'Smoothie & Salad Hijau',
    'kopi_minuman',
    'Smoothie buah segar, salad sayur, dan jus detox. Bisa pre-order untuk paket sehat harian.',
    'Stand 3, Pujasera Alun-alun, Singaparna',
    'Singaparna',
    'https://maps.app.goo.gl/smoothiesaladhijau',
    'https://images.unsplash.com/photo-1490731678285-2e5640f5a918?auto=format&fit=crop&w=400&h=400&q=80',
    'https://images.unsplash.com/photo-1490731678285-2e5640f5a918?auto=format&fit=crop&w=1200&h=600&q=80',
    'public',
    'approved',
    '00000000-0000-4000-8000-000000000001'::uuid,
    now(),
    false,
    60,
    '{"take_away": true, "dine_in": true, "pre_order": true, "bayar_kasir": true}'::jsonb,
    '{"tunai": true, "qris": true, "transfer": true}'::jsonb,
    2,
    4.60,
    21
  )
ON CONFLICT (id) DO UPDATE
SET
  logo_url = EXCLUDED.logo_url,
  foto_url = EXCLUDED.foto_url,
  deskripsi = EXCLUDED.deskripsi,
  metode_aktif = EXCLUDED.metode_aktif,
  metode_bayar_aktif = EXCLUDED.metode_bayar_aktif,
  pakai_nomor_meja = EXCLUDED.pakai_nomor_meja,
  durasi_meja_menit = EXCLUDED.durasi_meja_menit;

-- ----------------------------------------------------------------------------
-- 3. PIN kasir (default: 1234)
-- ----------------------------------------------------------------------------
INSERT INTO public.store_secrets (store_id, pin_hash)
VALUES
  ('20000000-0000-4000-8000-000000000014'::uuid, crypt('1234', gen_salt('bf'))),
  ('20000000-0000-4000-8000-000000000015'::uuid, crypt('1234', gen_salt('bf'))),
  ('20000000-0000-4000-8000-000000000016'::uuid, crypt('1234', gen_salt('bf')))
ON CONFLICT (store_id) DO NOTHING;

-- ----------------------------------------------------------------------------
-- 4. Info pembayaran toko
-- ----------------------------------------------------------------------------
INSERT INTO public.store_payment_info (store_id, qris_url, nama_merchant, bank, no_rekening, atas_nama)
VALUES
  (
    '20000000-0000-4000-8000-000000000014'::uuid,
    'https://placehold.co/600x600/ffffff/000000?text=QRIS+Seafood+Teh+Nia',
    'SEAFOOD BAKAR TEH NIA',
    'Mandiri', '1310012345678', 'Nia Kurniasih'
  ),
  (
    '20000000-0000-4000-8000-000000000015'::uuid,
    'https://placehold.co/600x600/ffffff/000000?text=QRIS+Nasi+Liwet+Bu+Euis',
    'DAPUR NASI LIWET BU EUIS',
    NULL, NULL, NULL
  ),
  (
    '20000000-0000-4000-8000-000000000016'::uuid,
    'https://placehold.co/600x600/ffffff/000000?text=QRIS+Smoothie+Salad+Hijau',
    'SMOOTHIE SALAD HIJAU',
    'BSI', '7001234567', 'Raka Pratama'
  )
ON CONFLICT (store_id) DO UPDATE
SET
  qris_url = EXCLUDED.qris_url,
  nama_merchant = EXCLUDED.nama_merchant,
  bank = EXCLUDED.bank,
  no_rekening = EXCLUDED.no_rekening,
  atas_nama = EXCLUDED.atas_nama;

-- ----------------------------------------------------------------------------
-- 5. Meja standalone untuk Dapur Nasi Liwet Bu Euis (pakai_nomor_meja = true)
--    (foodcourt shared tables dinonaktifkan oleh 16_disable_foodcourt_tables.sql;
--     ini meja milik toko sendiri, jadi tetap valid)
-- ----------------------------------------------------------------------------
INSERT INTO public.store_tables (id, store_id, venue_id, nomor, kapasitas, aktif)
SELECT
  ('40000000-0000-4000-8000-00000000050' || n::text)::uuid,
  '20000000-0000-4000-8000-000000000015'::uuid,
  NULL,
  n,
  CASE WHEN n <= 2 THEN 2 ELSE 4 END,
  true
FROM generate_series(1, 5) AS n
ON CONFLICT DO NOTHING;

-- ----------------------------------------------------------------------------
-- 6. Produk + HPP
-- ----------------------------------------------------------------------------
INSERT INTO public.products (id, store_id, nama, kategori, harga, stok, ambang_stok, foto_url, aktif)
VALUES
  -- Seafood Bakar Teh Nia
  ('30000000-0000-4000-8000-000000000141'::uuid, '20000000-0000-4000-8000-000000000014'::uuid, 'Ikan bakar sambal kecap', 'Seafood', 28000, 20, 5, 'https://images.unsplash.com/photo-1600175074394-f2f4c500f7ea?auto=format&fit=crop&w=800&h=800&q=80', true),
  ('30000000-0000-4000-8000-000000000142'::uuid, '20000000-0000-4000-8000-000000000014'::uuid, 'Cumi saus padang', 'Seafood', 32000, 15, 4, 'https://images.unsplash.com/photo-1672835849825-7ca881a4949f?auto=format&fit=crop&w=800&h=800&q=80', true),
  ('30000000-0000-4000-8000-000000000143'::uuid, '20000000-0000-4000-8000-000000000014'::uuid, 'Paket seafood 2 orang', 'Paket', 75000, 10, 3, 'https://images.unsplash.com/photo-1672835849825-7ca881a4949f?auto=format&fit=crop&w=800&h=800&q=80', true),
  ('30000000-0000-4000-8000-000000000144'::uuid, '20000000-0000-4000-8000-000000000014'::uuid, 'Nasi putih', 'Pelengkap', 5000, 60, 10, 'https://images.unsplash.com/photo-1561741888-ffd754a0f18e?auto=format&fit=crop&w=800&h=800&q=80', true),
  ('30000000-0000-4000-8000-000000000145'::uuid, '20000000-0000-4000-8000-000000000014'::uuid, 'Es kelapa muda', 'Minuman', 12000, 25, 5, 'https://images.unsplash.com/photo-1525385133512-2f3bdd039054?auto=format&fit=crop&w=800&h=800&q=80', true),

  -- Dapur Nasi Liwet Bu Euis
  ('30000000-0000-4000-8000-000000000151'::uuid, '20000000-0000-4000-8000-000000000015'::uuid, 'Nasi liwet ayam komplit', 'Nasi', 25000, 35, 8, 'https://images.unsplash.com/photo-1642653585455-d0be84e20271?auto=format&fit=crop&w=800&h=800&q=80', true),
  ('30000000-0000-4000-8000-000000000152'::uuid, '20000000-0000-4000-8000-000000000015'::uuid, 'Nasi liwet telur asin', 'Nasi', 20000, 30, 8, 'https://images.unsplash.com/photo-1561741888-ffd754a0f18e?auto=format&fit=crop&w=800&h=800&q=80', true),
  ('30000000-0000-4000-8000-000000000153'::uuid, '20000000-0000-4000-8000-000000000015'::uuid, 'Ayam goreng serundeng', 'Lauk', 12000, 28, 6, 'https://images.unsplash.com/photo-1600891964092-4316c288032e?auto=format&fit=crop&w=800&h=800&q=80', true),
  ('30000000-0000-4000-8000-000000000154'::uuid, '20000000-0000-4000-8000-000000000015'::uuid, 'Tahu tempe goreng', 'Lauk', 8000, 40, 8, 'https://images.unsplash.com/photo-1540189549336-e6e99c3679fe?auto=format&fit=crop&w=800&h=800&q=80', true),
  ('30000000-0000-4000-8000-000000000155'::uuid, '20000000-0000-4000-8000-000000000015'::uuid, 'Es teh manis', 'Minuman', 5000, 50, 10, 'https://images.unsplash.com/photo-1499638673689-79a0b5115d87?auto=format&fit=crop&w=800&h=800&q=80', true),

  -- Smoothie & Salad Hijau
  ('30000000-0000-4000-8000-000000000161'::uuid, '20000000-0000-4000-8000-000000000016'::uuid, 'Smoothie mangga pisang', 'Smoothie', 18000, 24, 5, 'https://images.unsplash.com/photo-1490731678285-2e5640f5a918?auto=format&fit=crop&w=800&h=800&q=80', true),
  ('30000000-0000-4000-8000-000000000162'::uuid, '20000000-0000-4000-8000-000000000016'::uuid, 'Smoothie berry mix', 'Smoothie', 22000, 18, 5, 'https://images.unsplash.com/photo-1502741224143-90386d7f8c82?auto=format&fit=crop&w=800&h=800&q=80', true),
  ('30000000-0000-4000-8000-000000000163'::uuid, '20000000-0000-4000-8000-000000000016'::uuid, 'Salad sayur ayam panggang', 'Salad', 28000, 14, 4, 'https://images.unsplash.com/photo-1512621776951-a57141f2eefd?auto=format&fit=crop&w=800&h=800&q=80', true),
  ('30000000-0000-4000-8000-000000000164'::uuid, '20000000-0000-4000-8000-000000000016'::uuid, 'Jus detox hijau', 'Jus', 16000, 20, 5, 'https://images.unsplash.com/photo-1610970881699-44a5587cabec?auto=format&fit=crop&w=800&h=800&q=80', true),
  ('30000000-0000-4000-8000-000000000165'::uuid, '20000000-0000-4000-8000-000000000016'::uuid, 'Granola bowl', 'Salad', 24000, 12, 3, 'https://images.unsplash.com/photo-1511690656952-34342bb7c2f2?auto=format&fit=crop&w=800&h=800&q=80', true)
ON CONFLICT (id) DO NOTHING;

INSERT INTO public.product_costs (product_id, store_id, hpp)
VALUES
  ('30000000-0000-4000-8000-000000000141'::uuid, '20000000-0000-4000-8000-000000000014'::uuid, 16000),
  ('30000000-0000-4000-8000-000000000142'::uuid, '20000000-0000-4000-8000-000000000014'::uuid, 18500),
  ('30000000-0000-4000-8000-000000000143'::uuid, '20000000-0000-4000-8000-000000000014'::uuid, 42000),
  ('30000000-0000-4000-8000-000000000144'::uuid, '20000000-0000-4000-8000-000000000014'::uuid, 1800),
  ('30000000-0000-4000-8000-000000000145'::uuid, '20000000-0000-4000-8000-000000000014'::uuid, 5000),

  ('30000000-0000-4000-8000-000000000151'::uuid, '20000000-0000-4000-8000-000000000015'::uuid, 13500),
  ('30000000-0000-4000-8000-000000000152'::uuid, '20000000-0000-4000-8000-000000000015'::uuid, 10000),
  ('30000000-0000-4000-8000-000000000153'::uuid, '20000000-0000-4000-8000-000000000015'::uuid, 7000),
  ('30000000-0000-4000-8000-000000000154'::uuid, '20000000-0000-4000-8000-000000000015'::uuid, 3500),
  ('30000000-0000-4000-8000-000000000155'::uuid, '20000000-0000-4000-8000-000000000015'::uuid, 1500),

  ('30000000-0000-4000-8000-000000000161'::uuid, '20000000-0000-4000-8000-000000000016'::uuid, 8500),
  ('30000000-0000-4000-8000-000000000162'::uuid, '20000000-0000-4000-8000-000000000016'::uuid, 11500),
  ('30000000-0000-4000-8000-000000000163'::uuid, '20000000-0000-4000-8000-000000000016'::uuid, 15000),
  ('30000000-0000-4000-8000-000000000164'::uuid, '20000000-0000-4000-8000-000000000016'::uuid, 7000),
  ('30000000-0000-4000-8000-000000000165'::uuid, '20000000-0000-4000-8000-000000000016'::uuid, 12000)
ON CONFLICT (product_id) DO NOTHING;

-- ----------------------------------------------------------------------------
-- 7. Booking meja (Dapur Nasi Liwet Bu Euis, standalone)
-- ----------------------------------------------------------------------------
INSERT INTO public.table_bookings (id, table_id, customer_id, waktu_mulai, waktu_selesai, status)
VALUES
  (
    '45000000-0000-4000-8000-000000000002'::uuid,
    '40000000-0000-4000-8000-000000000501'::uuid, -- Meja 1 Dapur Nasi Liwet Bu Euis
    '00000000-0000-4000-8000-000000000021'::uuid, -- Rina
    now() - interval '10 minutes',
    now() + interval '65 minutes',
    'active'
  )
ON CONFLICT (id) DO NOTHING;

-- ----------------------------------------------------------------------------
-- 8. Pesanan contoh
-- ----------------------------------------------------------------------------
-- 8a. Seafood Bakar Teh Nia: pre-order transfer, bukti diunggah (waiting_confirmation)
INSERT INTO public.orders (
  id, kode, store_id, customer_id, booking_id, sumber, mode_layanan,
  waktu_ambil, nama_pelanggan, no_wa_pelanggan, catatan,
  status_pesanan, status_bayar, total, created_at,
  tanggal_antrean, nomor_antrean, payment_due_at
)
VALUES
  (
    '50000000-0000-4000-8000-000000001401'::uuid,
    'LK-1401',
    '20000000-0000-4000-8000-000000000014'::uuid,
    '00000000-0000-4000-8000-000000000021'::uuid,
    NULL,
    'online',
    'pre_order',
    now() + interval '4 hours',
    'Rina Anggraini',
    '6281300000001',
    'Pre-order untuk makan siang rombongan, sambal dipisah.',
    'placed',
    'waiting_confirmation',
    131000,
    now() - interval '30 minutes',
    (now() AT TIME ZONE 'Asia/Jakarta')::date,
    1,
    now() + interval '30 minutes'
  )
ON CONFLICT (id) DO NOTHING;

INSERT INTO public.order_items (id, order_id, product_id, nama_snapshot, harga_snapshot, qty)
VALUES
  ('60000000-0000-4000-8000-000000001401'::uuid, '50000000-0000-4000-8000-000000001401'::uuid, '30000000-0000-4000-8000-000000000143'::uuid, 'Paket seafood 2 orang', 75000, 1),
  ('60000000-0000-4000-8000-000000001402'::uuid, '50000000-0000-4000-8000-000000001401'::uuid, '30000000-0000-4000-8000-000000000141'::uuid, 'Ikan bakar sambal kecap', 28000, 1),
  ('60000000-0000-4000-8000-000000001403'::uuid, '50000000-0000-4000-8000-000000001401'::uuid, '30000000-0000-4000-8000-000000000144'::uuid, 'Nasi putih', 5000, 2),
  ('60000000-0000-4000-8000-000000001404'::uuid, '50000000-0000-4000-8000-000000001401'::uuid, '30000000-0000-4000-8000-000000000145'::uuid, 'Es kelapa muda', 12000, 2)
ON CONFLICT (id) DO NOTHING;

INSERT INTO public.order_item_costs (order_item_id, store_id, hpp_snapshot)
VALUES
  ('60000000-0000-4000-8000-000000001401'::uuid, '20000000-0000-4000-8000-000000000014'::uuid, 42000),
  ('60000000-0000-4000-8000-000000001402'::uuid, '20000000-0000-4000-8000-000000000014'::uuid, 16000),
  ('60000000-0000-4000-8000-000000001403'::uuid, '20000000-0000-4000-8000-000000000014'::uuid, 1800),
  ('60000000-0000-4000-8000-000000001404'::uuid, '20000000-0000-4000-8000-000000000014'::uuid, 5000)
ON CONFLICT (order_item_id) DO NOTHING;

INSERT INTO public.payments (id, order_id, metode, nominal, status, bukti_path, bukti_diunggah_at, created_at, updated_at)
VALUES
  (
    '70000000-0000-4000-8000-000000001401'::uuid,
    '50000000-0000-4000-8000-000000001401'::uuid,
    'transfer',
    131000,
    'waiting_confirmation',
    'seed/demo-bukti-transfer-lk1401.jpg',
    now() - interval '25 minutes',
    now() - interval '30 minutes',
    now() - interval '25 minutes'
  )
ON CONFLICT (id) DO NOTHING;

-- 8b. Seafood Bakar Teh Nia: selesai lunas (online, QRIS)
INSERT INTO public.orders (
  id, kode, store_id, customer_id, booking_id, sumber, mode_layanan,
  waktu_ambil, nama_pelanggan, no_wa_pelanggan, catatan,
  status_pesanan, status_bayar, total, created_at,
  tanggal_antrean, nomor_antrean
)
VALUES
  (
    '50000000-0000-4000-8000-000000001402'::uuid,
    'LK-1402',
    '20000000-0000-4000-8000-000000000014'::uuid,
    '00000000-0000-4000-8000-000000000022'::uuid,
    NULL,
    'online',
    'dine_in',
    NULL,
    'Dewi Lestari',
    '6281300000002',
    NULL,
    'completed',
    'paid',
    60000,
    now() - interval '1 day' - interval '2 hours',
    ((now() - interval '1 day') AT TIME ZONE 'Asia/Jakarta')::date,
    1
  )
ON CONFLICT (id) DO NOTHING;

INSERT INTO public.order_items (id, order_id, product_id, nama_snapshot, harga_snapshot, qty)
VALUES
  ('60000000-0000-4000-8000-000000001405'::uuid, '50000000-0000-4000-8000-000000001402'::uuid, '30000000-0000-4000-8000-000000000141'::uuid, 'Ikan bakar sambal kecap', 28000, 1),
  ('60000000-0000-4000-8000-000000001406'::uuid, '50000000-0000-4000-8000-000000001402'::uuid, '30000000-0000-4000-8000-000000000142'::uuid, 'Cumi saus padang', 32000, 1)
ON CONFLICT (id) DO NOTHING;

INSERT INTO public.order_item_costs (order_item_id, store_id, hpp_snapshot)
VALUES
  ('60000000-0000-4000-8000-000000001405'::uuid, '20000000-0000-4000-8000-000000000014'::uuid, 16000),
  ('60000000-0000-4000-8000-000000001406'::uuid, '20000000-0000-4000-8000-000000000014'::uuid, 18500)
ON CONFLICT (order_item_id) DO NOTHING;

INSERT INTO public.payments (id, order_id, metode, nominal, status, paid_at, created_at, updated_at)
VALUES
  ('70000000-0000-4000-8000-000000001402'::uuid, '50000000-0000-4000-8000-000000001402'::uuid, 'qris', 60000, 'paid', now() - interval '1 day' - interval '2 hours', now() - interval '1 day' - interval '2 hours', now() - interval '1 day' - interval '2 hours')
ON CONFLICT (id) DO NOTHING;

-- 8c. Seafood Bakar Teh Nia: selesai lunas (POS tunai)
INSERT INTO public.orders (
  id, kode, store_id, customer_id, booking_id, sumber, mode_layanan,
  waktu_ambil, nama_pelanggan, no_wa_pelanggan, catatan,
  status_pesanan, status_bayar, total, created_at
)
VALUES
  (
    '50000000-0000-4000-8000-000000001403'::uuid,
    'LK-1403',
    '20000000-0000-4000-8000-000000000014'::uuid,
    NULL,
    NULL,
    'pos',
    'take_away',
    NULL,
    'Pelanggan Kasir',
    NULL,
    NULL,
    'completed',
    'paid',
    45000,
    now() - interval '1 day' + interval '4 hours'
  )
ON CONFLICT (id) DO NOTHING;

INSERT INTO public.order_items (id, order_id, product_id, nama_snapshot, harga_snapshot, qty)
VALUES
  ('60000000-0000-4000-8000-000000001407'::uuid, '50000000-0000-4000-8000-000000001403'::uuid, '30000000-0000-4000-8000-000000000141'::uuid, 'Ikan bakar sambal kecap', 28000, 1),
  ('60000000-0000-4000-8000-000000001408'::uuid, '50000000-0000-4000-8000-000000001403'::uuid, '30000000-0000-4000-8000-000000000145'::uuid, 'Es kelapa muda', 12000, 1),
  ('60000000-0000-4000-8000-000000001409'::uuid, '50000000-0000-4000-8000-000000001403'::uuid, '30000000-0000-4000-8000-000000000144'::uuid, 'Nasi putih', 5000, 1)
ON CONFLICT (id) DO NOTHING;

INSERT INTO public.order_item_costs (order_item_id, store_id, hpp_snapshot)
VALUES
  ('60000000-0000-4000-8000-000000001407'::uuid, '20000000-0000-4000-8000-000000000014'::uuid, 16000),
  ('60000000-0000-4000-8000-000000001408'::uuid, '20000000-0000-4000-8000-000000000014'::uuid, 5000),
  ('60000000-0000-4000-8000-000000001409'::uuid, '20000000-0000-4000-8000-000000000014'::uuid, 1800)
ON CONFLICT (order_item_id) DO NOTHING;

INSERT INTO public.payments (id, order_id, metode, nominal, uang_diterima, kembalian, status, paid_at, created_at, updated_at)
VALUES
  ('70000000-0000-4000-8000-000000001403'::uuid, '50000000-0000-4000-8000-000000001403'::uuid, 'tunai', 45000, 50000, 5000, 'paid', now() - interval '1 day' + interval '4 hours', now() - interval '1 day' + interval '4 hours', now() - interval '1 day' + interval '4 hours')
ON CONFLICT (id) DO NOTHING;

-- 8d. Dapur Nasi Liwet Bu Euis: dine-in meja (booking aktif), QRIS paid, preparing
INSERT INTO public.orders (
  id, kode, store_id, customer_id, booking_id, sumber, mode_layanan,
  waktu_ambil, nama_pelanggan, no_wa_pelanggan, catatan,
  status_pesanan, status_bayar, total, created_at,
  tanggal_antrean, nomor_antrean
)
VALUES
  (
    '50000000-0000-4000-8000-000000001501'::uuid,
    'LK-1501',
    '20000000-0000-4000-8000-000000000015'::uuid,
    '00000000-0000-4000-8000-000000000021'::uuid,
    '45000000-0000-4000-8000-000000000002'::uuid,
    'online',
    'dine_in',
    NULL,
    'Rina Anggraini',
    '6281300000001',
    'Makan di tempat meja 1.',
    'preparing',
    'paid',
    50000,
    now() - interval '36 minutes',
    (now() AT TIME ZONE 'Asia/Jakarta')::date,
    1
  )
ON CONFLICT (id) DO NOTHING;

INSERT INTO public.order_items (id, order_id, product_id, nama_snapshot, harga_snapshot, qty)
VALUES
  ('60000000-0000-4000-8000-000000001501'::uuid, '50000000-0000-4000-8000-000000001501'::uuid, '30000000-0000-4000-8000-000000000151'::uuid, 'Nasi liwet ayam komplit', 25000, 1),
  ('60000000-0000-4000-8000-000000001502'::uuid, '50000000-0000-4000-8000-000000001501'::uuid, '30000000-0000-4000-8000-000000000152'::uuid, 'Nasi liwet telur asin', 20000, 1),
  ('60000000-0000-4000-8000-000000001503'::uuid, '50000000-0000-4000-8000-000000001501'::uuid, '30000000-0000-4000-8000-000000000155'::uuid, 'Es teh manis', 5000, 1)
ON CONFLICT (id) DO NOTHING;

INSERT INTO public.order_item_costs (order_item_id, store_id, hpp_snapshot)
VALUES
  ('60000000-0000-4000-8000-000000001501'::uuid, '20000000-0000-4000-8000-000000000015'::uuid, 13500),
  ('60000000-0000-4000-8000-000000001502'::uuid, '20000000-0000-4000-8000-000000000015'::uuid, 10000),
  ('60000000-0000-4000-8000-000000001503'::uuid, '20000000-0000-4000-8000-000000000015'::uuid, 1500)
ON CONFLICT (order_item_id) DO NOTHING;

INSERT INTO public.payments (id, order_id, metode, nominal, status, bukti_path, bukti_diunggah_at, paid_at, created_at, updated_at)
VALUES
  ('70000000-0000-4000-8000-000000001501'::uuid, '50000000-0000-4000-8000-000000001501'::uuid, 'qris', 50000, 'paid', 'seed/demo-bukti-qris-lk1501.jpg', now() - interval '35 minutes', now() - interval '33 minutes', now() - interval '36 minutes', now() - interval '33 minutes')
ON CONFLICT (id) DO NOTHING;

-- 8e. Dapur Nasi Liwet Bu Euis: completed, take-away, tunai
INSERT INTO public.orders (
  id, kode, store_id, customer_id, booking_id, sumber, mode_layanan,
  waktu_ambil, nama_pelanggan, no_wa_pelanggan, catatan,
  status_pesanan, status_bayar, total, created_at,
  tanggal_antrean, nomor_antrean
)
VALUES
  (
    '50000000-0000-4000-8000-000000001502'::uuid,
    'LK-1502',
    '20000000-0000-4000-8000-000000000015'::uuid,
    '00000000-0000-4000-8000-000000000022'::uuid,
    NULL,
    'online',
    'take_away',
    NULL,
    'Dewi Lestari',
    '6281300000002',
    NULL,
    'completed',
    'paid',
    33000,
    now() - interval '2 days' + interval '1 hour',
    ((now() - interval '2 days') AT TIME ZONE 'Asia/Jakarta')::date,
    1
  )
ON CONFLICT (id) DO NOTHING;

INSERT INTO public.order_items (id, order_id, product_id, nama_snapshot, harga_snapshot, qty)
VALUES
  ('60000000-0000-4000-8000-000000001504'::uuid, '50000000-0000-4000-8000-000000001502'::uuid, '30000000-0000-4000-8000-000000000151'::uuid, 'Nasi liwet ayam komplit', 25000, 1),
  ('60000000-0000-4000-8000-000000001505'::uuid, '50000000-0000-4000-8000-000000001502'::uuid, '30000000-0000-4000-8000-000000000154'::uuid, 'Tahu tempe goreng', 8000, 1)
ON CONFLICT (id) DO NOTHING;

INSERT INTO public.order_item_costs (order_item_id, store_id, hpp_snapshot)
VALUES
  ('60000000-0000-4000-8000-000000001504'::uuid, '20000000-0000-4000-8000-000000000015'::uuid, 13500),
  ('60000000-0000-4000-8000-000000001505'::uuid, '20000000-0000-4000-8000-000000000015'::uuid, 3500)
ON CONFLICT (order_item_id) DO NOTHING;

INSERT INTO public.payments (id, order_id, metode, nominal, status, paid_at, created_at, updated_at)
VALUES
  ('70000000-0000-4000-8000-000000001502'::uuid, '50000000-0000-4000-8000-000000001502'::uuid, 'tunai', 33000, 'paid', now() - interval '2 days' + interval '1 hour', now() - interval '2 days' + interval '1 hour', now() - interval '2 days' + interval '1 hour')
ON CONFLICT (id) DO NOTHING;

-- 8f. Smoothie & Salad Hijau: pre-order QRIS, belum bayar (unpaid)
INSERT INTO public.orders (
  id, kode, store_id, customer_id, booking_id, sumber, mode_layanan,
  waktu_ambil, nama_pelanggan, no_wa_pelanggan, catatan,
  status_pesanan, status_bayar, total, created_at,
  tanggal_antrean, nomor_antrean, payment_due_at
)
VALUES
  (
    '50000000-0000-4000-8000-000000001601'::uuid,
    'LK-1601',
    '20000000-0000-4000-8000-000000000016'::uuid,
    '00000000-0000-4000-8000-000000000021'::uuid,
    NULL,
    'online',
    'pre_order',
    now() + interval '3 hours',
    'Rina Anggraini',
    '6281300000001',
    'Pickup jam 3 sore, tolong tanpa gula tambahan.',
    'placed',
    'unpaid',
    46000,
    now() - interval '12 minutes',
    (now() AT TIME ZONE 'Asia/Jakarta')::date,
    1,
    now() + interval '48 minutes'
  )
ON CONFLICT (id) DO NOTHING;

INSERT INTO public.order_items (id, order_id, product_id, nama_snapshot, harga_snapshot, qty)
VALUES
  ('60000000-0000-4000-8000-000000001601'::uuid, '50000000-0000-4000-8000-000000001601'::uuid, '30000000-0000-4000-8000-000000000161'::uuid, 'Smoothie mangga pisang', 18000, 1),
  ('60000000-0000-4000-8000-000000001602'::uuid, '50000000-0000-4000-8000-000000001601'::uuid, '30000000-0000-4000-8000-000000000163'::uuid, 'Salad sayur ayam panggang', 28000, 1)
ON CONFLICT (id) DO NOTHING;

INSERT INTO public.order_item_costs (order_item_id, store_id, hpp_snapshot)
VALUES
  ('60000000-0000-4000-8000-000000001601'::uuid, '20000000-0000-4000-8000-000000000016'::uuid, 8500),
  ('60000000-0000-4000-8000-000000001602'::uuid, '20000000-0000-4000-8000-000000000016'::uuid, 15000)
ON CONFLICT (order_item_id) DO NOTHING;

INSERT INTO public.payments (id, order_id, metode, nominal, status, expires_at, created_at, updated_at)
VALUES
  ('70000000-0000-4000-8000-000000001601'::uuid, '50000000-0000-4000-8000-000000001601'::uuid, 'qris', 46000, 'unpaid', now() + interval '48 minutes', now() - interval '12 minutes', now() - interval '12 minutes')
ON CONFLICT (id) DO NOTHING;

-- 8g. Smoothie & Salad Hijau: completed, take-away, QRIS paid
INSERT INTO public.orders (
  id, kode, store_id, customer_id, booking_id, sumber, mode_layanan,
  waktu_ambil, nama_pelanggan, no_wa_pelanggan, catatan,
  status_pesanan, status_bayar, total, created_at,
  tanggal_antrean, nomor_antrean
)
VALUES
  (
    '50000000-0000-4000-8000-000000001602'::uuid,
    'LK-1602',
    '20000000-0000-4000-8000-000000000016'::uuid,
    '00000000-0000-4000-8000-000000000021'::uuid,
    NULL,
    'online',
    'take_away',
    NULL,
    'Rina Anggraini',
    '6281300000001',
    NULL,
    'completed',
    'paid',
    40000,
    now() - interval '1 day' - interval '3 hours',
    ((now() - interval '1 day') AT TIME ZONE 'Asia/Jakarta')::date,
    1
  )
ON CONFLICT (id) DO NOTHING;

INSERT INTO public.order_items (id, order_id, product_id, nama_snapshot, harga_snapshot, qty)
VALUES
  ('60000000-0000-4000-8000-000000001603'::uuid, '50000000-0000-4000-8000-000000001602'::uuid, '30000000-0000-4000-8000-000000000161'::uuid, 'Smoothie mangga pisang', 18000, 1),
  ('60000000-0000-4000-8000-000000001604'::uuid, '50000000-0000-4000-8000-000000001602'::uuid, '30000000-0000-4000-8000-000000000162'::uuid, 'Smoothie berry mix', 22000, 1)
ON CONFLICT (id) DO NOTHING;

INSERT INTO public.order_item_costs (order_item_id, store_id, hpp_snapshot)
VALUES
  ('60000000-0000-4000-8000-000000001603'::uuid, '20000000-0000-4000-8000-000000000016'::uuid, 8500),
  ('60000000-0000-4000-8000-000000001604'::uuid, '20000000-0000-4000-8000-000000000016'::uuid, 11500)
ON CONFLICT (order_item_id) DO NOTHING;

INSERT INTO public.payments (id, order_id, metode, nominal, status, paid_at, created_at, updated_at)
VALUES
  ('70000000-0000-4000-8000-000000001602'::uuid, '50000000-0000-4000-8000-000000001602'::uuid, 'qris', 40000, 'paid', now() - interval '1 day' - interval '3 hours', now() - interval '1 day' - interval '3 hours', now() - interval '1 day' - interval '3 hours')
ON CONFLICT (id) DO NOTHING;

-- ----------------------------------------------------------------------------
-- 9. Ulasan (untuk pesanan completed + paid)
-- ----------------------------------------------------------------------------
INSERT INTO public.reviews (id, order_id, store_id, customer_id, rating, komentar, created_at)
VALUES
  ('80000000-0000-4000-8000-000000000005'::uuid, '50000000-0000-4000-8000-000000001402'::uuid, '20000000-0000-4000-8000-000000000014'::uuid, '00000000-0000-4000-8000-000000000022'::uuid, 5, 'Ikan bakarnya segar, bumbu meresap. Cocok buat makan rame-rame.', now() - interval '1 day'),
  ('80000000-0000-4000-8000-000000000006'::uuid, '50000000-0000-4000-8000-000000001502'::uuid, '20000000-0000-4000-8000-000000000015'::uuid, '00000000-0000-4000-8000-000000000022'::uuid, 5, 'Nasi liwetnya wangi, lauknya lengkap. Porsi kenyang.', now() - interval '2 days' + interval '3 hours'),
  ('80000000-0000-4000-8000-000000000007'::uuid, '50000000-0000-4000-8000-000000001602'::uuid, '20000000-0000-4000-8000-000000000016'::uuid, '00000000-0000-4000-8000-000000000021'::uuid, 4, 'Smoothienya segar dan tidak terlalu manis, recommended.', now() - interval '1 day' - interval '2 hours')
ON CONFLICT (id) DO NOTHING;

-- ----------------------------------------------------------------------------
-- 10. Biaya operasional contoh
-- ----------------------------------------------------------------------------
INSERT INTO public.expenses (id, store_id, nama, nominal, tanggal)
VALUES
  ('90000000-0000-4000-8000-000000000014'::uuid, '20000000-0000-4000-8000-000000000014'::uuid, 'Sewa stand foodcourt', 1200000, (now() - interval '6 days')::date),
  ('90000000-0000-4000-8000-000000000015'::uuid, '20000000-0000-4000-8000-000000000014'::uuid, 'Beli es batu & gas',   250000,  (now() - interval '2 days')::date),
  ('90000000-0000-4000-8000-000000000016'::uuid, '20000000-0000-4000-8000-000000000015'::uuid, 'Belanja bahan pasar',  600000,  (now() - interval '1 day')::date),
  ('90000000-0000-4000-8000-000000000017'::uuid, '20000000-0000-4000-8000-000000000015'::uuid, 'Gas & minyak',         180000,  (now() - interval '3 days')::date),
  ('90000000-0000-4000-8000-000000000018'::uuid, '20000000-0000-4000-8000-000000000016'::uuid, 'Sewa stand foodcourt', 900000,  (now() - interval '5 days')::date),
  ('90000000-0000-4000-8000-000000000019'::uuid, '20000000-0000-4000-8000-000000000016'::uuid, 'Beli buah segar',      350000,  (now() - interval '1 day')::date)
ON CONFLICT (id) DO NOTHING;

-- ----------------------------------------------------------------------------
-- 11. Notifikasi contoh
-- ----------------------------------------------------------------------------
INSERT INTO public.notifications (id, user_id, order_id, judul, isi, sudah_dibaca, created_at)
VALUES
  (
    'a0000000-0000-4000-8000-000000000003'::uuid,
    '00000000-0000-4000-8000-000000000015'::uuid, -- owner Teh Nia
    '50000000-0000-4000-8000-000000001401'::uuid,
    'Bukti transfer diunggah (LK-1401)',
    'Pelanggan Rina Anggraini mengunggah bukti bayar transfer Rp131.000 untuk pre-order. Silakan cek mutasi.',
    false,
    now() - interval '25 minutes'
  )
ON CONFLICT (id) DO NOTHING;

-- ----------------------------------------------------------------------------
-- 12. Naikkan sequence kode order agar tidak bentrok dengan seed
-- ----------------------------------------------------------------------------
SELECT setval(
  'public.order_code_seq',
  GREATEST(1602, (SELECT last_value FROM public.order_code_seq)),
  true
);

-- Selesai.
-- Akun owner baru (password: password123, PIN kasir: 1234):
--   Teh Nia      6281200000005  -> Seafood Bakar Teh Nia
--   Bu Euis      6281200000006  -> Dapur Nasi Liwet Bu Euis
--   Raka Pratama 6281200000007  -> Smoothie & Salad Hijau
