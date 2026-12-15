-- ============================================================================
-- LapakKita - 16_admin_ops_payment_timeout_push.sql
-- Penyelesaian modul admin, batas waktu pembayaran otomatis, dan antrean FCM.
--
-- Bergantung pada : 01-15 sudah dijalankan.
-- Aman dijalankan ulang (idempotent).
--
-- Daftar isi:
--   1. Pengaturan platform + batas waktu pembayaran (default 60 menit)
--   2. Fungsi expire_unpaid_orders() + penjadwalan pg_cron (opsional)
--   3. Guard unggah bukti setelah batas waktu
--   4. RPC admin: verifikasi toko, moderasi ulasan, simpan foodcourt
--   5. Antrean push FCM (push_queue + claim/complete untuk Edge Function)
--   6. RPC laporan tambahan: rata-rata volume produk 30 hari
-- ============================================================================

SET search_path TO public, extensions;

-- ----------------------------------------------------------------------------
-- 1. PENGATURAN PLATFORM + BATAS WAKTU PEMBAYARAN
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.platform_settings (
  key text PRIMARY KEY,
  value jsonb NOT NULL,
  updated_at timestamptz NOT NULL DEFAULT now()
);

DROP TRIGGER IF EXISTS trg_platform_settings_updated_at ON public.platform_settings;
CREATE TRIGGER trg_platform_settings_updated_at
  BEFORE UPDATE ON public.platform_settings
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

ALTER TABLE public.platform_settings ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "platform_settings_select_all" ON public.platform_settings;
CREATE POLICY "platform_settings_select_all"
  ON public.platform_settings FOR SELECT
  TO anon, authenticated
  USING (true);

DROP POLICY IF EXISTS "platform_settings_admin_write" ON public.platform_settings;
CREATE POLICY "platform_settings_admin_write"
  ON public.platform_settings FOR ALL
  TO authenticated
  USING (public.is_admin())
  WITH CHECK (public.is_admin());

INSERT INTO public.platform_settings(key, value)
VALUES ('payment_timeout_minutes', '60'::jsonb)
ON CONFLICT (key) DO NOTHING;

CREATE OR REPLACE FUNCTION public.payment_timeout_minutes()
RETURNS integer
LANGUAGE sql
STABLE
SET search_path = public, extensions
AS $$
  SELECT GREATEST(
    5,
    COALESCE(
      (SELECT (value #>> '{}')::integer
       FROM public.platform_settings
       WHERE key = 'payment_timeout_minutes'),
      60
    )
  );
$$;

GRANT EXECUTE ON FUNCTION public.payment_timeout_minutes() TO anon, authenticated;

-- ----------------------------------------------------------------------------
-- 1b. Kolom tenggat pembayaran
-- ----------------------------------------------------------------------------
ALTER TABLE public.orders ADD COLUMN IF NOT EXISTS payment_due_at timestamptz;
ALTER TABLE public.payments ADD COLUMN IF NOT EXISTS expires_at timestamptz;

CREATE INDEX IF NOT EXISTS idx_orders_payment_due
  ON public.orders (payment_due_at)
  WHERE payment_due_at IS NOT NULL AND status_bayar = 'unpaid';

-- Isi tenggat untuk transaksi lama yang masih menunggu pembayaran digital.
UPDATE public.orders o
SET payment_due_at = o.created_at + make_interval(mins => public.payment_timeout_minutes())
FROM public.payments p
WHERE p.order_id = o.id
  AND o.payment_due_at IS NULL
  AND o.status_bayar = 'unpaid'
  AND o.sumber = 'online'
  AND p.status = 'unpaid'
  AND p.metode IN ('qris', 'transfer');

UPDATE public.payments p
SET expires_at = o.payment_due_at
FROM public.orders o
WHERE o.id = p.order_id
  AND p.expires_at IS NULL
  AND o.payment_due_at IS NOT NULL
  AND p.status = 'unpaid';

-- Saat pembayaran digital dibuat, pasang tenggat otomatis.
CREATE OR REPLACE FUNCTION public.set_payment_deadline()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, extensions
AS $$
DECLARE
  v_due timestamptz;
BEGIN
  IF NEW.metode NOT IN ('qris', 'transfer') OR NEW.status <> 'unpaid' THEN
    RETURN NEW;
  END IF;

  SELECT COALESCE(payment_due_at, now() + make_interval(mins => public.payment_timeout_minutes()))
  INTO v_due
  FROM public.orders
  WHERE id = NEW.order_id;

  IF v_due IS NOT NULL THEN
    UPDATE public.orders
    SET payment_due_at = v_due
    WHERE id = NEW.order_id AND payment_due_at IS NULL;

    UPDATE public.payments
    SET expires_at = v_due
    WHERE id = NEW.id AND expires_at IS NULL;
  END IF;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_payments_set_deadline ON public.payments;
CREATE TRIGGER trg_payments_set_deadline
  AFTER INSERT ON public.payments
  FOR EACH ROW EXECUTE FUNCTION public.set_payment_deadline();

-- ----------------------------------------------------------------------------
-- 2. FUNGSI KEDALUWARSA OTOMATIS
--    Dipanggil terjadwal (pg_cron) atau malas dari frontend/admin.
--    Mengembalikan jumlah pesanan yang dikedaluwarsakan.
-- ----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.expire_unpaid_orders(p_limit integer DEFAULT 500)
RETURNS integer
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, extensions
AS $$
DECLARE
  v_uid uuid := auth.uid();
  v_order public.orders%ROWTYPE;
  v_item record;
  v_count integer := 0;
  v_limit integer := GREATEST(1, LEAST(COALESCE(p_limit, 500), 2000));
BEGIN
  -- Boleh dipanggil user login (untuk pembersihan malas) atau service role/cron.
  IF v_uid IS NULL AND current_user NOT IN ('postgres', 'service_role', 'supabase_admin') THEN
    RAISE EXCEPTION 'Autentikasi diperlukan';
  END IF;

  FOR v_order IN
    SELECT o.*
    FROM public.orders o
    WHERE o.sumber = 'online'
      AND o.status_bayar = 'unpaid'
      AND o.payment_due_at IS NOT NULL
      AND o.payment_due_at < now()
      AND o.status_pesanan IN ('placed', 'confirmed', 'preparing')
      AND EXISTS (
        SELECT 1 FROM public.payments p
        WHERE p.order_id = o.id
          AND p.status = 'unpaid'
          AND p.metode IN ('qris', 'transfer')
      )
    ORDER BY o.payment_due_at
    FOR UPDATE SKIP LOCKED
    LIMIT v_limit
  LOOP
    UPDATE public.orders
    SET
      status_pesanan = 'cancelled',
      status_bayar = 'expired',
      alasan_tolak = 'Batas waktu pembayaran habis'
    WHERE id = v_order.id;

    UPDATE public.payments
    SET status = 'expired', expires_at = COALESCE(expires_at, v_order.payment_due_at)
    WHERE order_id = v_order.id AND status = 'unpaid';

    -- Kembalikan stok.
    FOR v_item IN
      SELECT product_id, qty FROM public.order_items WHERE order_id = v_order.id
    LOOP
      UPDATE public.products
      SET stok = stok + v_item.qty
      WHERE id = v_item.product_id;
    END LOOP;

    -- Lepas meja bila tidak dipakai pesanan aktif lain.
    IF v_order.booking_id IS NOT NULL THEN
      IF NOT EXISTS (
        SELECT 1 FROM public.orders
        WHERE booking_id = v_order.booking_id
          AND id <> v_order.id
          AND status_pesanan NOT IN ('rejected', 'cancelled', 'completed')
      ) THEN
        UPDATE public.table_bookings
        SET status = 'cancelled'
        WHERE id = v_order.booking_id AND status = 'active';
      END IF;
    END IF;

    PERFORM public.notify_user(
      v_order.customer_id,
      v_order.id,
      'Pembayaran kedaluwarsa',
      'Batas waktu pembayaran pesanan ' || v_order.kode
        || ' habis. Pesanan dibatalkan otomatis dan stok dikembalikan.'
    );

    v_count := v_count + 1;
  END LOOP;

  RETURN v_count;
END;
$$;

REVOKE EXECUTE ON FUNCTION public.expire_unpaid_orders(integer) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.expire_unpaid_orders(integer) TO authenticated, service_role;

-- Jadwalkan tiap 5 menit bila pg_cron tersedia. Bila belum, abaikan diam-diam.
DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_extension WHERE extname = 'pg_cron') THEN
    PERFORM cron.schedule(
      'lapakkita-expire-unpaid-orders',
      '*/5 * * * *',
      'SELECT public.expire_unpaid_orders(500);'
    );
  END IF;
EXCEPTION
  WHEN OTHERS THEN
    RAISE NOTICE 'pg_cron belum aktif; jalankan expire_unpaid_orders() dari Edge Function/cron lain.';
END;
$$;

-- ----------------------------------------------------------------------------
-- 3. GUARD UNGGAH BUKTI SETELAH TENGGAT
-- ----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.guard_payment_proof_deadline()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, extensions
AS $$
DECLARE
  v_due timestamptz;
BEGIN
  IF NEW.status = 'waiting_confirmation'
     AND NEW.bukti_path IS NOT NULL
     AND (OLD.status IS DISTINCT FROM NEW.status
          OR OLD.bukti_path IS DISTINCT FROM NEW.bukti_path) THEN
    SELECT payment_due_at INTO v_due FROM public.orders WHERE id = NEW.order_id;

    IF v_due IS NOT NULL AND v_due < now() THEN
      RAISE EXCEPTION 'Batas waktu pembayaran sudah lewat. Silakan buat pesanan baru.';
    END IF;
  END IF;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_payments_guard_deadline ON public.payments;
CREATE TRIGGER trg_payments_guard_deadline
  BEFORE UPDATE ON public.payments
  FOR EACH ROW EXECUTE FUNCTION public.guard_payment_proof_deadline();

-- ----------------------------------------------------------------------------
-- 4. RPC ADMIN
-- ----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.admin_verify_store(
  p_store_id uuid,
  p_decision text,
  p_alasan text DEFAULT NULL
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, extensions
AS $$
DECLARE
  v_uid uuid := auth.uid();
  v_store public.stores%ROWTYPE;
  v_reason text;
BEGIN
  IF v_uid IS NULL OR NOT public.is_admin() THEN
    RAISE EXCEPTION 'Hanya admin platform yang boleh memverifikasi toko';
  END IF;

  IF p_decision NOT IN ('approved', 'rejected') THEN
    RAISE EXCEPTION 'Keputusan harus approved atau rejected';
  END IF;

  SELECT * INTO v_store FROM public.stores WHERE id = p_store_id FOR UPDATE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Toko tidak ditemukan';
  END IF;

  v_reason := NULLIF(trim(COALESCE(p_alasan, '')), '');
  IF p_decision = 'rejected' AND v_reason IS NULL THEN
    RAISE EXCEPTION 'Alasan penolakan wajib diisi';
  END IF;

  UPDATE public.stores
  SET
    status_verifikasi = p_decision,
    alasan_tolak = CASE WHEN p_decision = 'rejected' THEN v_reason ELSE NULL END,
    verified_by = v_uid,
    verified_at = now()
  WHERE id = p_store_id
  RETURNING * INTO v_store;

  PERFORM public.notify_user(
    v_store.owner_id,
    NULL,
    CASE WHEN p_decision = 'approved' THEN 'Toko disetujui' ELSE 'Pendaftaran toko ditolak' END,
    CASE
      WHEN p_decision = 'approved'
        THEN 'Selamat! Toko ' || v_store.nama || ' sudah tampil di marketplace.'
      ELSE 'Pendaftaran toko ' || v_store.nama || ' ditolak. Alasan: ' || COALESCE(v_reason, '-')
    END
  );

  RETURN to_jsonb(v_store);
END;
$$;

REVOKE EXECUTE ON FUNCTION public.admin_verify_store(uuid, text, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.admin_verify_store(uuid, text, text) TO authenticated;

CREATE OR REPLACE FUNCTION public.admin_toggle_review(p_review_id uuid)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, extensions
AS $$
DECLARE
  v_uid uuid := auth.uid();
  v_review public.reviews%ROWTYPE;
BEGIN
  IF v_uid IS NULL OR NOT public.is_admin() THEN
    RAISE EXCEPTION 'Hanya admin platform yang boleh memoderasi ulasan';
  END IF;

  SELECT * INTO v_review FROM public.reviews WHERE id = p_review_id FOR UPDATE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Ulasan tidak ditemukan';
  END IF;

  UPDATE public.reviews
  SET
    disembunyikan = NOT v_review.disembunyikan,
    moderated_by = v_uid,
    moderated_at = now()
  WHERE id = p_review_id
  RETURNING * INTO v_review;

  RETURN to_jsonb(v_review);
END;
$$;

REVOKE EXECUTE ON FUNCTION public.admin_toggle_review(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.admin_toggle_review(uuid) TO authenticated;

CREATE OR REPLACE FUNCTION public.admin_save_venue(p_venue jsonb)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, extensions
AS $$
DECLARE
  v_uid uuid := auth.uid();
  v_id uuid;
  v_nama text := NULLIF(trim(COALESCE(p_venue ->> 'nama', '')), '');
  v_alamat text := NULLIF(trim(COALESCE(p_venue ->> 'alamat', '')), '');
  v_area text := NULLIF(trim(COALESCE(p_venue ->> 'area', '')), '');
  v_maps text := NULLIF(trim(COALESCE(p_venue ->> 'maps_url', '')), '');
  v_slug text := NULLIF(trim(COALESCE(p_venue ->> 'slug', '')), '');
  v_logo text := NULLIF(trim(COALESCE(p_venue ->> 'logo_url', '')), '');
  v_table_count integer;
  v_venue public.venues%ROWTYPE;
  i integer;
BEGIN
  IF v_uid IS NULL OR NOT public.is_admin() THEN
    RAISE EXCEPTION 'Hanya admin platform yang boleh mengelola foodcourt';
  END IF;

  IF v_nama IS NULL OR v_alamat IS NULL OR v_area IS NULL THEN
    RAISE EXCEPTION 'Nama, alamat, dan area foodcourt wajib diisi';
  END IF;

  IF v_maps IS NULL OR NOT public.is_valid_gmaps_url(v_maps) THEN
    RAISE EXCEPTION 'Link Google Maps wajib menggunakan HTTPS Google Maps';
  END IF;

  IF v_slug IS NULL THEN
    v_slug := regexp_replace(lower(v_nama), '[^a-z0-9]+', '-', 'g');
    v_slug := trim(both '-' from v_slug);
  END IF;

  v_table_count := GREATEST(1, LEAST(COALESCE((p_venue ->> 'tableCount')::integer, 6), 40));

  IF (p_venue ->> 'id') IS NOT NULL AND length(trim(p_venue ->> 'id')) > 0 THEN
    v_id := (p_venue ->> 'id')::uuid;

    UPDATE public.venues
    SET nama = v_nama,
        slug = v_slug,
        alamat = v_alamat,
        area = v_area,
        maps_url = v_maps,
        logo_url = COALESCE(v_logo, logo_url)
    WHERE id = v_id
    RETURNING * INTO v_venue;

    IF NOT FOUND THEN
      RAISE EXCEPTION 'Foodcourt tidak ditemukan';
    END IF;
  ELSE
    INSERT INTO public.venues (
      nama, slug, alamat, area, maps_url, logo_url, jam_buka, created_by
    )
    VALUES (
      v_nama,
      v_slug,
      v_alamat,
      v_area,
      v_maps,
      COALESCE(v_logo, 'brand-mark.svg'),
      '{"0":{"open":"09:00","close":"22:00","closed":false},"1":{"open":"09:00","close":"22:00","closed":false},"2":{"open":"09:00","close":"22:00","closed":false},"3":{"open":"09:00","close":"22:00","closed":false},"4":{"open":"09:00","close":"22:00","closed":false},"5":{"open":"09:00","close":"22:00","closed":false},"6":{"open":"09:00","close":"22:00","closed":false}}'::jsonb,
      v_uid
    )
    RETURNING * INTO v_venue;

    v_id := v_venue.id;
  END IF;

  -- Sinkronkan meja bersama: tambah yang belum ada, aktifkan/nonaktifkan sesuai jumlah.
  FOR i IN 1..v_table_count LOOP
    IF NOT EXISTS (
      SELECT 1 FROM public.store_tables
      WHERE venue_id = v_id AND nomor = i
    ) THEN
      INSERT INTO public.store_tables (venue_id, nomor, kapasitas, aktif)
      VALUES (v_id, i, 4, true);
    END IF;
  END LOOP;

  UPDATE public.store_tables
  SET aktif = (nomor <= v_table_count)
  WHERE venue_id = v_id;

  RETURN to_jsonb(v_venue);
END;
$$;

REVOKE EXECUTE ON FUNCTION public.admin_save_venue(jsonb) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.admin_save_venue(jsonb) TO authenticated;

-- ----------------------------------------------------------------------------
-- 5. ANTREAN PUSH FCM
--    Edge Function `send-fcm` mengambil baris pending, mengirim ke FCM HTTP v1,
--    lalu menandai hasilnya. Tabel tidak dapat diakses langsung oleh klien.
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.push_queue (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  notification_id uuid REFERENCES public.notifications(id) ON DELETE CASCADE,
  user_id uuid REFERENCES public.profiles(id) ON DELETE CASCADE,
  token text NOT NULL,
  title text NOT NULL,
  body text NOT NULL,
  data jsonb NOT NULL DEFAULT '{}'::jsonb,
  status text NOT NULL DEFAULT 'pending'
    CHECK (status IN ('pending', 'sending', 'sent', 'failed')),
  attempts integer NOT NULL DEFAULT 0,
  last_error text,
  created_at timestamptz NOT NULL DEFAULT now(),
  sent_at timestamptz
);

CREATE INDEX IF NOT EXISTS idx_push_queue_pending
  ON public.push_queue (created_at)
  WHERE status = 'pending';

ALTER TABLE public.push_queue ENABLE ROW LEVEL SECURITY;
-- Tidak ada policy: hanya service_role/definer yang boleh mengakses.

CREATE OR REPLACE FUNCTION public.enqueue_push_for_notification()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, extensions
AS $$
BEGIN
  INSERT INTO public.push_queue (notification_id, user_id, token, title, body, data)
  SELECT
    NEW.id,
    NEW.user_id,
    pt.token,
    NEW.judul,
    NEW.isi,
    jsonb_build_object(
      'notification_id', NEW.id,
      'order_id', NEW.order_id
    )
  FROM public.push_tokens pt
  WHERE pt.user_id = NEW.user_id;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_notifications_enqueue_push ON public.notifications;
CREATE TRIGGER trg_notifications_enqueue_push
  AFTER INSERT ON public.notifications
  FOR EACH ROW EXECUTE FUNCTION public.enqueue_push_for_notification();

CREATE OR REPLACE FUNCTION public.claim_push_queue(p_limit integer DEFAULT 50)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, extensions
AS $$
DECLARE
  v_rows jsonb;
  v_limit integer := GREATEST(1, LEAST(COALESCE(p_limit, 50), 500));
BEGIN
  IF current_user NOT IN ('postgres', 'service_role', 'supabase_admin')
     AND NOT public.is_admin() THEN
    RAISE EXCEPTION 'Hanya service role yang boleh mengambil antrean push';
  END IF;

  WITH picked AS (
    SELECT id
    FROM public.push_queue
    WHERE status = 'pending'
      AND attempts < 5
      AND created_at > now() - interval '2 days'
    ORDER BY created_at
    FOR UPDATE SKIP LOCKED
    LIMIT v_limit
  ), updated AS (
    UPDATE public.push_queue q
    SET status = 'sending', attempts = q.attempts + 1
    FROM picked
    WHERE q.id = picked.id
    RETURNING q.*
  )
  SELECT COALESCE(jsonb_agg(to_jsonb(updated)), '[]'::jsonb)
  INTO v_rows
  FROM updated;

  RETURN v_rows;
END;
$$;

REVOKE EXECUTE ON FUNCTION public.claim_push_queue(integer) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.claim_push_queue(integer) TO service_role;

CREATE OR REPLACE FUNCTION public.complete_push_queue(
  p_id uuid,
  p_success boolean,
  p_error text DEFAULT NULL
)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, extensions
AS $$
BEGIN
  IF current_user NOT IN ('postgres', 'service_role', 'supabase_admin') THEN
    RAISE EXCEPTION 'Hanya service role yang boleh menyelesaikan antrean push';
  END IF;

  UPDATE public.push_queue
  SET
    status = CASE
      WHEN p_success THEN 'sent'
      WHEN attempts >= 5 THEN 'failed'
      ELSE 'pending'
    END,
    last_error = CASE WHEN p_success THEN NULL ELSE left(COALESCE(p_error, 'unknown error'), 1000) END,
    sent_at = CASE WHEN p_success THEN now() ELSE sent_at END
  WHERE id = p_id;
END;
$$;

REVOKE EXECUTE ON FUNCTION public.complete_push_queue(uuid, boolean, text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.complete_push_queue(uuid, boolean, text) TO service_role;

-- Hapus token FCM yang sudah tidak valid (dipanggil Edge Function).
CREATE OR REPLACE FUNCTION public.delete_push_token(p_token text)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, extensions
AS $$
BEGIN
  IF current_user NOT IN ('postgres', 'service_role', 'supabase_admin') THEN
    RAISE EXCEPTION 'Hanya service role yang boleh menghapus token push';
  END IF;

  DELETE FROM public.push_tokens WHERE token = p_token;
END;
$$;

REVOKE EXECUTE ON FUNCTION public.delete_push_token(text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.delete_push_token(text) TO service_role;

-- ----------------------------------------------------------------------------
-- 6. RPC TAMBAHAN: rata-rata volume produk 30 hari
-- ----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.get_product_avg_volume(
  p_store_id uuid,
  p_product_id uuid
)
RETURNS integer
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public, extensions
AS $$
DECLARE
  v_uid uuid := auth.uid();
  v_qty bigint := 0;
BEGIN
  IF v_uid IS NULL THEN
    RAISE EXCEPTION 'Autentikasi diperlukan';
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM public.stores WHERE id = p_store_id AND owner_id = v_uid
  ) THEN
    RAISE EXCEPTION 'Anda tidak memiliki akses ke toko ini';
  END IF;

  SELECT COALESCE(SUM(oi.qty), 0)::bigint
  INTO v_qty
  FROM public.orders o
  JOIN public.order_items oi ON oi.order_id = o.id
  WHERE o.store_id = p_store_id
    AND o.status_pesanan = 'completed'
    AND o.status_bayar = 'paid'
    AND o.created_at >= now() - interval '30 days'
    AND oi.product_id = p_product_id;

  RETURN GREATEST(1, ROUND(v_qty::numeric / 30.0)::integer);
END;
$$;

REVOKE EXECUTE ON FUNCTION public.get_product_avg_volume(uuid, uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.get_product_avg_volume(uuid, uuid) TO authenticated;

-- ----------------------------------------------------------------------------
-- Selesai.
-- ----------------------------------------------------------------------------
