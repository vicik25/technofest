-- ============================================================================
-- LapakKita - 15_owner_upgrade.sql
-- Mengizinkan pengguna yang sudah login menaikkan perannya sendiri menjadi
-- pemilik UMKM sebelum melengkapi profil toko.
--
-- Alur frontend: daftar akun -> upgrade_to_owner() -> /owner/setup ->
-- register_owner() membuat toko. Tanpa RPC ini, akun baru berperan customer
-- dan halaman setup pemilik menolak akses.
--
-- Keamanan:
--   - hanya untuk auth.uid() yang sedang login;
--   - tidak bisa menaikkan role menjadi admin;
--   - tidak bisa dipakai bila akun sudah memiliki toko;
--   - EXECUTE hanya untuk authenticated.
-- Bergantung pada : 01-14
-- Aman dijalankan ulang.
-- ============================================================================

SET search_path TO public, extensions;

CREATE OR REPLACE FUNCTION public.upgrade_to_owner(
  p_nama text,
  p_no_wa text
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, extensions
AS $$
DECLARE
  v_uid uuid := auth.uid();
  v_wa text;
  v_profile public.profiles%ROWTYPE;
BEGIN
  IF v_uid IS NULL THEN
    RAISE EXCEPTION 'Autentikasi diperlukan';
  END IF;

  IF EXISTS (SELECT 1 FROM public.stores WHERE owner_id = v_uid) THEN
    RAISE EXCEPTION 'Akun ini sudah memiliki toko';
  END IF;

  v_wa := public.normalize_wa_number(p_no_wa);
  IF v_wa IS NULL OR v_wa !~ '^62[0-9]{8,13}$' THEN
    RAISE EXCEPTION 'Nomor WhatsApp tidak valid';
  END IF;

  UPDATE public.profiles
  SET
    nama = COALESCE(NULLIF(trim(p_nama), ''), nama),
    no_wa = v_wa,
    role = CASE WHEN role = 'admin' THEN 'admin' ELSE 'owner' END
  WHERE id = v_uid
  RETURNING * INTO v_profile;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Profil tidak ditemukan';
  END IF;

  RETURN to_jsonb(v_profile);
END;
$$;

REVOKE EXECUTE ON FUNCTION public.upgrade_to_owner(text, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.upgrade_to_owner(text, text) TO authenticated;
