-- Atomic product and HPP save. Run after migrations 01-16.

SET search_path TO public, extensions;

CREATE OR REPLACE FUNCTION public.save_product_with_cost(
  p_store_id uuid,
  p_product jsonb,
  p_hpp bigint
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, extensions
AS $$
DECLARE
  v_uid uuid := auth.uid();
  v_product public.products%ROWTYPE;
  v_product_id uuid;
BEGIN
  IF v_uid IS NULL THEN
    RAISE EXCEPTION 'Autentikasi diperlukan';
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM public.stores
    WHERE id = p_store_id AND owner_id = v_uid
  ) THEN
    RAISE EXCEPTION 'Anda tidak memiliki akses ke toko ini';
  END IF;

  IF p_product IS NULL OR jsonb_typeof(p_product) <> 'object' THEN
    RAISE EXCEPTION 'Data produk tidak valid';
  END IF;

  IF p_hpp IS NULL OR p_hpp < 0 THEN
    RAISE EXCEPTION 'HPP harus berupa angka nol atau lebih';
  END IF;

  IF NULLIF(trim(COALESCE(p_product ->> 'id', '')), '') IS NOT NULL THEN
    v_product_id := (p_product ->> 'id')::uuid;

    UPDATE public.products
    SET
      nama = trim(COALESCE(p_product ->> 'nama', '')),
      kategori = COALESCE(NULLIF(trim(p_product ->> 'kategori'), ''), 'Menu Utama'),
      harga = (p_product ->> 'harga')::bigint,
      stok = COALESCE((p_product ->> 'stok')::integer, 0),
      ambang_stok = COALESCE((p_product ->> 'ambang_stok')::integer, 5),
      foto_url = COALESCE(NULLIF(trim(p_product ->> 'foto_url'), ''), 'dish-showcase.svg'),
      aktif = COALESCE((p_product ->> 'aktif')::boolean, true)
    WHERE id = v_product_id
      AND store_id = p_store_id
    RETURNING * INTO v_product;

    IF NOT FOUND THEN
      RAISE EXCEPTION 'Produk tidak ditemukan atau bukan milik toko ini';
    END IF;
  ELSE
    INSERT INTO public.products (
      store_id, nama, kategori, harga, stok, ambang_stok, foto_url, aktif
    )
    VALUES (
      p_store_id,
      trim(COALESCE(p_product ->> 'nama', '')),
      COALESCE(NULLIF(trim(p_product ->> 'kategori'), ''), 'Menu Utama'),
      (p_product ->> 'harga')::bigint,
      COALESCE((p_product ->> 'stok')::integer, 0),
      COALESCE((p_product ->> 'ambang_stok')::integer, 5),
      COALESCE(NULLIF(trim(p_product ->> 'foto_url'), ''), 'dish-showcase.svg'),
      COALESCE((p_product ->> 'aktif')::boolean, true)
    )
    RETURNING * INTO v_product;
  END IF;

  INSERT INTO public.product_costs (product_id, store_id, hpp)
  VALUES (v_product.id, p_store_id, p_hpp)
  ON CONFLICT (product_id) DO UPDATE
  SET store_id = EXCLUDED.store_id,
      hpp = EXCLUDED.hpp,
      updated_at = now();

  RETURN to_jsonb(v_product);
END;
$$;

REVOKE EXECUTE ON FUNCTION public.save_product_with_cost(uuid, jsonb, bigint) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.save_product_with_cost(uuid, jsonb, bigint) TO authenticated;
