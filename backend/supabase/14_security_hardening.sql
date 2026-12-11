-- ============================================================================
-- LapakKita - 14_security_hardening.sql                  [PERBAIKAN KEAMANAN]
-- Menutup dua temuan kritis dari review backend:
--
--   1. guard_profile_role_change() dan guard_store_fields() memakai
--      current_user di dalam SECURITY DEFINER. Pada SECURITY DEFINER,
--      current_user adalah PEMILIK fungsi (biasanya postgres), bukan
--      pemanggil, sehingga pengecekan "apakah pemanggil privileged" selalu
--      bernilai benar. Akibatnya:
--        - pelanggan bisa mengubah role dirinya menjadi admin;
--        - pemilik toko bisa menyetujui (approved) tokonya sendiri.
--      Perbaikan: kedua trigger dibuat SECURITY INVOKER agar current_user
--      benar-benar mencerminkan role yang sedang aktif.
--
--   2. handle_payment_gateway_webhook() juga memakai current_user di dalam
--      SECURITY DEFINER, sehingga siapa pun yang bisa memanggil RPC dapat
--      menandai pesanan lunas atau membatalkannya. Perbaikan: cek role dari
--      klaim JWT/session_user, lalu cabut hak EXECUTE dari anon/authenticated.
--
-- Bergantung pada : 01-13
-- Aman dijalankan ulang.
-- ============================================================================

SET search_path TO public, extensions;

-- ----------------------------------------------------------------------------
-- 1. guard_profile_role_change -> SECURITY INVOKER
-- ----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.guard_profile_role_change()
RETURNS trigger
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path = public, extensions
AS $$
BEGIN
  IF NEW.role IS DISTINCT FROM OLD.role THEN
    IF current_user NOT IN ('postgres', 'service_role', 'supabase_admin', 'supabase_auth_admin')
       AND NOT public.is_admin() THEN
      RAISE EXCEPTION 'Tidak diizinkan mengubah peran akun secara langsung';
    END IF;
  END IF;
  RETURN NEW;
END;
$$;

ALTER FUNCTION public.guard_profile_role_change() SECURITY INVOKER;

-- ----------------------------------------------------------------------------
-- 2. guard_store_fields -> SECURITY INVOKER
-- ----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.guard_store_fields()
RETURNS trigger
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path = public, extensions
AS $$
DECLARE
  v_is_privileged boolean;
BEGIN
  v_is_privileged := (
    current_user IN ('postgres', 'service_role', 'supabase_admin')
    OR public.is_admin()
  );

  IF TG_OP = 'INSERT' THEN
    IF NOT v_is_privileged THEN
      NEW.rating_avg := 0.00;
      NEW.rating_count := 0;
      NEW.alasan_tolak := NULL;
      NEW.verified_by := NULL;
      NEW.verified_at := NULL;
      NEW.status_verifikasi := CASE WHEN NEW.mode_toko = 'private' THEN 'approved' ELSE 'pending' END;
    END IF;
    RETURN NEW;
  END IF;

  IF TG_OP = 'UPDATE' THEN
    IF NOT v_is_privileged THEN
      NEW.owner_id := OLD.owner_id;
      NEW.rating_avg := OLD.rating_avg;
      NEW.rating_count := OLD.rating_count;

      IF NEW.mode_toko = 'private' THEN
        NEW.status_verifikasi := 'approved';
        NEW.alasan_tolak := NULL;
      ELSIF OLD.mode_toko = 'private' AND NEW.mode_toko = 'public' THEN
        NEW.status_verifikasi := 'pending';
        NEW.alasan_tolak := NULL;
        NEW.verified_by := NULL;
        NEW.verified_at := NULL;
      ELSIF OLD.status_verifikasi = 'rejected' AND NEW.mode_toko = 'public' THEN
        -- Pemilik memperbaiki profil setelah ditolak -> masuk antrean ulang
        NEW.status_verifikasi := 'pending';
        NEW.alasan_tolak := NULL;
        NEW.verified_by := NULL;
        NEW.verified_at := NULL;
      ELSE
        NEW.status_verifikasi := OLD.status_verifikasi;
        NEW.alasan_tolak := OLD.alasan_tolak;
        NEW.verified_by := OLD.verified_by;
        NEW.verified_at := OLD.verified_at;
      END IF;
    ELSE
      IF NEW.status_verifikasi IS DISTINCT FROM OLD.status_verifikasi
         AND NEW.status_verifikasi IN ('approved', 'rejected')
         AND auth.uid() IS NOT NULL THEN
        NEW.verified_by := COALESCE(NEW.verified_by, auth.uid());
        NEW.verified_at := COALESCE(NEW.verified_at, now());
      END IF;
    END IF;
    RETURN NEW;
  END IF;

  RETURN NEW;
END;
$$;

ALTER FUNCTION public.guard_store_fields() SECURITY INVOKER;

-- ----------------------------------------------------------------------------
-- 3. handle_payment_gateway_webhook -> hanya server/service_role
--    Tetap SECURITY DEFINER karena perlu menulis orders/payments lintas RLS.
--    session_user dipakai untuk pemanggilan langsung (psql/migrasi), sedangkan
--    klaim JWT dipakai untuk PostgREST/Supabase.
-- ----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.handle_payment_gateway_webhook(
  p_order_id uuid,
  p_gateway_ref text,
  p_new_status text
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, extensions
AS $$
DECLARE
  v_order public.orders%ROWTYPE;
  v_item record;
  v_jwt_role text := NULLIF(current_setting('request.jwt.claim.role', true), '');
BEGIN
  IF v_jwt_role IS NULL THEN
    v_jwt_role := NULLIF(current_setting('request.jwt.claims', true), '')::jsonb ->> 'role';
  END IF;

  IF session_user NOT IN ('postgres', 'service_role', 'supabase_admin')
     AND v_jwt_role IS DISTINCT FROM 'service_role' THEN
    RAISE EXCEPTION 'Hanya layanan server yang dapat memanggil webhook pembayaran';
  END IF;

  IF p_new_status NOT IN ('paid', 'failed', 'expired') THEN
    RAISE EXCEPTION 'Status gateway tidak valid';
  END IF;

  SELECT * INTO v_order FROM public.orders WHERE id = p_order_id FOR UPDATE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Pesanan tidak ditemukan';
  END IF;

  IF v_order.status_bayar = p_new_status THEN
    RETURN to_jsonb(v_order);
  END IF;

  UPDATE public.payments
  SET
    status = p_new_status,
    gateway_ref = COALESCE(p_gateway_ref, gateway_ref),
    paid_at = CASE WHEN p_new_status = 'paid' THEN now() ELSE paid_at END
  WHERE order_id = p_order_id;

  IF p_new_status = 'paid' THEN
    UPDATE public.orders SET status_bayar = 'paid' WHERE id = p_order_id RETURNING * INTO v_order;
  ELSE
    -- Pembayaran gagal / kedaluwarsa: batalkan pesanan, kembalikan stok, lepas meja
    UPDATE public.orders
    SET
      status_bayar = p_new_status,
      status_pesanan = CASE
        WHEN status_pesanan IN ('placed', 'confirmed') THEN 'cancelled'
        ELSE status_pesanan
      END,
      alasan_tolak = COALESCE(alasan_tolak, 'Pembayaran ' || p_new_status)
    WHERE id = p_order_id
    RETURNING * INTO v_order;

    IF v_order.status_pesanan = 'cancelled' THEN
      FOR v_item IN SELECT product_id, qty FROM public.order_items WHERE order_id = p_order_id LOOP
        UPDATE public.products SET stok = stok + v_item.qty WHERE id = v_item.product_id;
      END LOOP;

      IF v_order.booking_id IS NOT NULL THEN
        IF NOT EXISTS (
          SELECT 1 FROM public.orders
          WHERE booking_id = v_order.booking_id
            AND id <> p_order_id
            AND status_pesanan NOT IN ('rejected', 'cancelled', 'completed')
        ) THEN
          UPDATE public.table_bookings SET status = 'cancelled' WHERE id = v_order.booking_id AND status = 'active';
        END IF;
      END IF;
    END IF;
  END IF;

  RETURN to_jsonb(v_order);
END;
$$;

-- Webhook hanya untuk server. Jangan biarkan anon/authenticated memanggilnya.
REVOKE EXECUTE ON FUNCTION public.handle_payment_gateway_webhook(uuid, text, text)
  FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.handle_payment_gateway_webhook(uuid, text, text)
  TO service_role;
