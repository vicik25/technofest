\set ON_ERROR_STOP off
\pset pager off
\set rina '00000000-0000-4000-8000-000000000021'
\set budi '00000000-0000-4000-8000-000000000011'
\set admin '00000000-0000-4000-8000-000000000001'
\set geprek '20000000-0000-4000-8000-000000000001'

\echo '=== T1 pelanggan tidak boleh menaikkan role sendiri -> harus error'
SET ROLE authenticated; SELECT set_config('request.jwt.claim.sub', :'rina', false);
UPDATE public.profiles SET role = 'admin' WHERE id = :'rina'::uuid;
RESET ROLE;
SELECT role AS role_rina_setelah_percobaan FROM public.profiles WHERE id = :'rina'::uuid;

\echo '=== T2 pemilik tidak boleh menyetujui tokonya sendiri -> status tetap pending'
UPDATE public.stores SET status_verifikasi = 'pending' WHERE id = :'geprek'::uuid;
SET ROLE authenticated; SELECT set_config('request.jwt.claim.sub', :'budi', false);
UPDATE public.stores SET status_verifikasi = 'approved' WHERE id = :'geprek'::uuid;
RESET ROLE;
SELECT status_verifikasi AS status_setelah_percobaan FROM public.stores WHERE id = :'geprek'::uuid;

\echo '=== T3 admin tetap boleh menyetujui toko (guard tidak over-restrictif)'
SET ROLE authenticated; SELECT set_config('request.jwt.claim.sub', :'admin', false);
UPDATE public.stores SET status_verifikasi = 'approved' WHERE id = :'geprek'::uuid;
RESET ROLE;
SELECT status_verifikasi AS status_setelah_admin FROM public.stores WHERE id = :'geprek'::uuid;

\echo '=== T4 siapkan pesanan QRIS baru yang belum dibayar'
UPDATE public.stores SET jam_buka = (
  SELECT jsonb_object_agg(d::text, '{"open":"00:00","close":"23:59","closed":false}'::jsonb)
  FROM generate_series(0, 6) d
) WHERE id = :'geprek'::uuid;
SET ROLE authenticated; SELECT set_config('request.jwt.claim.sub', :'rina', false);
SELECT create_order(
  :'geprek'::uuid,
  '[{"product_id":"30000000-0000-4000-8000-000000000001","qty":1}]'::jsonb,
  'take_away',
  'qris',
  now() + interval '30 min'
) ->> 'order_id' AS o \gset
RESET ROLE;
SELECT status_bayar AS status_awal FROM public.orders WHERE id = :'o'::uuid;

\echo '=== T5 anon tidak boleh memanggil webhook pembayaran -> harus error'
SET ROLE anon; SELECT set_config('request.jwt.claim.sub', '', false);
SELECT public.handle_payment_gateway_webhook(:'o'::uuid, 'x', 'paid');
RESET ROLE;

\echo '=== T6 pelanggan login juga tidak boleh memanggil webhook -> harus error'
SET ROLE authenticated; SELECT set_config('request.jwt.claim.sub', :'rina', false);
SELECT public.handle_payment_gateway_webhook(:'o'::uuid, 'x', 'paid');
RESET ROLE;

\echo '=== T7 status bayar pesanan tetap unpaid setelah percobaan di atas'
SELECT status_bayar AS status_akhir FROM public.orders WHERE id = :'o'::uuid;
