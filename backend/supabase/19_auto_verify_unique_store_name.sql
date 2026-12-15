-- ============================================================================
-- LapakKita - 19_auto_verify_unique_store_name.sql
-- Auto-verifikasi toko publik saat pendaftaran bila nama toko belum dipakai.
--
-- Permintaan: saat daftar, jika nama toko tidak sama dengan toko lain maka
-- toko publik bisa langsung diverifikasi.
--
-- Catatan:
--   - Perbandingan nama memakai lower(trim(nama)) agar variasi spasi/kapital
--     dianggap sama.
--   - Jika nama sudah dipakai toko lain, status tetap "pending" (alur moderasi
--     admin seperti sebelumnya).
--   - Toko private tetap langsung "approved".
--   - Trigger guard_store_fields juga diperbarui karena trigger INSERT akan
--     menimpa status yang dikirim oleh RPC.
--
-- Bergantung pada : 01-15
-- Aman dijalankan ulang.
-- ============================================================================

SET search_path TO public, extensions;

-- ----------------------------------------------------------------------------
-- 1. register_owner: auto-approve publik bila nama toko unik
-- ----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.register_owner(
  p_nama text,
  p_no_wa text,
  p_store_data jsonb
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, extensions
AS $$
DECLARE
  v_uid uuid := auth.uid();
  v_wa text;
  v_store_nama text;
  v_base_slug text;
  v_slug text;
  v_suffix integer := 0;
  v_mode text;
  v_status text;
  v_name_taken boolean := false;
  v_store public.stores%ROWTYPE;
BEGIN
  IF v_uid IS NULL THEN
    RAISE EXCEPTION 'Autentikasi diperlukan';
  END IF;

  v_wa := public.normalize_wa_number(p_no_wa);
  IF v_wa IS NULL OR v_wa !~ '^62[0-9]{8,13}$' THEN
    RAISE EXCEPTION 'Nomor WhatsApp tidak valid';
  END IF;

  IF EXISTS (SELECT 1 FROM public.stores WHERE owner_id = v_uid) THEN
    RAISE EXCEPTION 'Akun ini sudah memiliki toko';
  END IF;

  v_store_nama := trim(COALESCE(p_store_data ->> 'nama', ''));
  IF v_store_nama = '' THEN
    RAISE EXCEPTION 'Nama toko wajib diisi';
  END IF;

  SELECT EXISTS (
    SELECT 1
    FROM public.stores s
    WHERE lower(trim(s.nama)) = lower(trim(v_store_nama))
  ) INTO v_name_taken;

  v_base_slug := NULLIF(trim(COALESCE(p_store_data ->> 'slug', '')), '');
  IF v_base_slug IS NULL THEN
    v_base_slug := regexp_replace(lower(v_store_nama), '[^a-z0-9]+', '-', 'g');
    v_base_slug := trim(both '-' FROM v_base_slug);
  END IF;
  IF v_base_slug = '' THEN
    v_base_slug := 'toko';
  END IF;

  v_slug := v_base_slug;
  WHILE EXISTS (SELECT 1 FROM public.stores WHERE slug = v_slug) LOOP
    v_suffix := v_suffix + 1;
    v_slug := v_base_slug || '-' || v_suffix::text;
  END LOOP;

  v_mode := COALESCE(NULLIF(p_store_data ->> 'mode_toko', ''), 'public');
  IF v_mode NOT IN ('public', 'private') THEN
    RAISE EXCEPTION 'Mode toko harus public atau private';
  END IF;
  v_status := CASE
    WHEN v_mode = 'private' THEN 'approved'
    WHEN v_name_taken THEN 'pending'
    ELSE 'approved'
  END;

  -- Sinkronkan profil & naikkan role menjadi owner
  INSERT INTO public.profiles (id, nama, no_wa, role)
  VALUES (v_uid, trim(p_nama), v_wa, 'owner')
  ON CONFLICT (id) DO UPDATE
  SET
    nama = EXCLUDED.nama,
    no_wa = EXCLUDED.no_wa,
    role = CASE WHEN public.profiles.role = 'admin' THEN 'admin' ELSE 'owner' END;

  INSERT INTO public.stores (
    owner_id,
    venue_id,
    slug,
    nama,
    kategori,
    deskripsi,
    alamat,
    area,
    maps_url,
    logo_url,
    foto_url,
    jam_buka,
    mode_toko,
    status_verifikasi,
    pakai_nomor_meja,
    durasi_meja_menit,
    metode_aktif,
    preorder_min_jam
  )
  VALUES (
    v_uid,
    NULLIF(p_store_data ->> 'venue_id', '')::uuid,
    v_slug,
    v_store_nama,
    p_store_data ->> 'kategori',
    trim(COALESCE(p_store_data ->> 'deskripsi', '')),
    trim(COALESCE(p_store_data ->> 'alamat', '')),
    trim(COALESCE(p_store_data ->> 'area', '')),
    trim(COALESCE(p_store_data ->> 'maps_url', '')),
    trim(COALESCE(p_store_data ->> 'logo_url', '')),
    NULLIF(trim(COALESCE(p_store_data ->> 'foto_url', '')), ''),
    COALESCE(
      p_store_data -> 'jam_buka',
      '{
        "0": {"open": "09:00", "close": "21:00", "closed": false},
        "1": {"open": "09:00", "close": "21:00", "closed": false},
        "2": {"open": "09:00", "close": "21:00", "closed": false},
        "3": {"open": "09:00", "close": "21:00", "closed": false},
        "4": {"open": "09:00", "close": "21:00", "closed": false},
        "5": {"open": "09:00", "close": "21:00", "closed": false},
        "6": {"open": "09:00", "close": "21:00", "closed": false}
      }'::jsonb
    ),
    v_mode,
    v_status,
    COALESCE((p_store_data ->> 'pakai_nomor_meja')::boolean, false),
    COALESCE((p_store_data ->> 'durasi_meja_menit')::integer, 90),
    COALESCE(
      p_store_data -> 'metode_aktif',
      '{"take_away": true, "dine_in": true, "pre_order": false, "bayar_kasir": true}'::jsonb
    ),
    COALESCE((p_store_data ->> 'preorder_min_jam')::integer, 24)
  )
  RETURNING * INTO v_store;

  RETURN to_jsonb(v_store);
END;
$$;

-- ----------------------------------------------------------------------------
-- 2. guard_store_fields: hormati auto-approve nama unik saat INSERT publik
-- ----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.guard_store_fields()
RETURNS trigger
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path = public, extensions
AS $$
DECLARE
  v_is_privileged boolean;
  v_name_taken boolean := false;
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

      IF NEW.mode_toko = 'private' THEN
        NEW.status_verifikasi := 'approved';
      ELSE
        SELECT EXISTS (
          SELECT 1
          FROM public.stores s
          WHERE lower(trim(s.nama)) = lower(trim(NEW.nama))
            AND s.id <> COALESCE(NEW.id, '00000000-0000-0000-0000-000000000000'::uuid)
        ) INTO v_name_taken;

        NEW.status_verifikasi := CASE WHEN v_name_taken THEN 'pending' ELSE 'approved' END;
      END IF;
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
