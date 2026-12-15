-- ============================================================================
-- LapakKita - 16_disable_foodcourt_tables.sql
-- Menonaktifkan meja bersama foodcourt (store_tables dengan venue_id IS NOT NULL)
-- sehingga pemilihan nomor meja hanya berlaku untuk toko mandiri (non-foodcourt)
-- yang mengaktifkan `pakai_nomor_meja = true`.
--
-- Bergantung pada : 02_tables.sql, 08_payment_functions.sql
-- ============================================================================

SET search_path TO public, extensions;

UPDATE public.store_tables
SET aktif = false
WHERE venue_id IS NOT NULL
  AND aktif = true;
