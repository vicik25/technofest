-- Replace placeholder/unsuitable seeded media for selected demo stores.
-- These public Unsplash URLs are references only; this SQL does not upload files.

BEGIN;

WITH media (slug, logo_url, foto_url, seeded_logo_url, seeded_foto_url) AS (
  VALUES
    (
      'warung-ayam-geprek-pesisir',
      'https://images.unsplash.com/photo-1604908176997-125f25cc6f3d?auto=format&fit=crop&w=400&h=400&q=80',
      'https://images.unsplash.com/photo-1562967916-eb82221dfb92?auto=format&fit=crop&w=1200&h=600&q=80',
      NULL,
      NULL
    ),
    (
      'kopi-senja',
      'https://images.unsplash.com/photo-1572442388796-11668a67e53d?auto=format&fit=crop&w=400&h=400&q=80',
      'https://images.unsplash.com/photo-1517701550927-30cf4ba1dba5?auto=format&fit=crop&w=1200&h=600&q=80',
      NULL,
      NULL
    ),
    (
      'seafood-bakar-teh-nia',
      'https://images.unsplash.com/photo-1519708227418-c8fd9a32b7a2?auto=format&fit=crop&w=400&h=400&q=80',
      'https://images.unsplash.com/photo-1559339352-11d035aa65de?auto=format&fit=crop&w=1200&h=600&q=80',
      'https://images.unsplash.com/photo-1600175074394-f2f4c500f7ea?auto=format&fit=crop&w=400&h=400&q=80',
      'https://images.unsplash.com/photo-1600175074394-f2f4c500f7ea?auto=format&fit=crop&w=1200&h=600&q=80'
    ),
    (
      'dapur-nasi-liwet-bu-euis',
      'https://images.unsplash.com/photo-1596560548464-f010549b84d7?auto=format&fit=crop&w=400&h=400&q=80',
      'https://images.unsplash.com/photo-1512058564366-18510be2db19?auto=format&fit=crop&w=1200&h=600&q=80',
      'https://images.unsplash.com/photo-1642653585455-d0be84e20271?auto=format&fit=crop&w=400&h=400&q=80',
      'https://images.unsplash.com/photo-1642653585455-d0be84e20271?auto=format&fit=crop&w=1200&h=600&q=80'
    ),
    (
      'smoothie-salad-hijau',
      'https://images.unsplash.com/photo-1638176066666-ffb2f013c7dd?auto=format&fit=crop&w=400&h=400&q=80',
      'https://images.unsplash.com/photo-1546069901-ba9599a7e63c?auto=format&fit=crop&w=1200&h=600&q=80',
      'https://images.unsplash.com/photo-1490731678285-2e5640f5a918?auto=format&fit=crop&w=400&h=400&q=80',
      'https://images.unsplash.com/photo-1490731678285-2e5640f5a918?auto=format&fit=crop&w=1200&h=600&q=80'
    )
)
UPDATE public.stores AS s
SET
  logo_url = CASE
    WHEN s.logo_url IS NULL OR btrim(s.logo_url) = '' OR s.logo_url ILIKE '%placehold.co/%'
      OR s.logo_url IN ('brand-mark.svg', 'dish-showcase.svg')
      OR s.logo_url = media.seeded_logo_url
      THEN media.logo_url
    ELSE s.logo_url
  END,
  foto_url = CASE
    WHEN s.foto_url IS NULL OR btrim(s.foto_url) = '' OR s.foto_url ILIKE '%placehold.co/%'
      OR s.foto_url IN ('brand-mark.svg', 'dish-showcase.svg')
      OR s.foto_url = media.seeded_foto_url
      THEN media.foto_url
    ELSE s.foto_url
  END,
  updated_at = now()
FROM media
WHERE s.slug = media.slug
  AND (
    s.logo_url IS NULL OR btrim(s.logo_url) = '' OR s.logo_url ILIKE '%placehold.co/%'
    OR s.foto_url IS NULL OR btrim(s.foto_url) = '' OR s.foto_url ILIKE '%placehold.co/%'
    OR s.logo_url IN ('brand-mark.svg', 'dish-showcase.svg')
    OR s.foto_url IN ('brand-mark.svg', 'dish-showcase.svg')
    OR s.logo_url = media.seeded_logo_url OR s.foto_url = media.seeded_foto_url
  );

WITH media (store_slug, product_name, foto_url, seeded_foto_url) AS (
  VALUES
    (
      'warung-ayam-geprek-pesisir',
      'ayam geprek original',
      'https://images.unsplash.com/photo-1604908176997-125f25cc6f3d?auto=format&fit=crop&w=800&h=800&q=75',
      NULL
    ),
    (
      'warung-ayam-geprek-pesisir',
      'ayam geprek keju',
      'https://images.unsplash.com/photo-1562967916-eb82221dfb92?auto=format&fit=crop&w=800&h=800&q=75',
      NULL
    ),
    (
      'warung-ayam-geprek-pesisir',
      'es teh manis',
      'https://images.unsplash.com/photo-1499638673689-79a0b5115d87?auto=format&fit=crop&w=800&h=800&q=75',
      NULL
    ),
    (
      'warung-ayam-geprek-pesisir',
      'tempe goreng',
      'https://images.unsplash.com/photo-1540189549336-e6e99c3679fe?auto=format&fit=crop&w=800&h=800&q=75',
      NULL
    ),
    (
      'kopi-senja',
      'kopi susu senja',
      'https://images.unsplash.com/photo-1572442388796-11668a67e53d?auto=format&fit=crop&w=800&h=800&q=75',
      NULL
    ),
    (
      'kopi-senja',
      'matcha latte',
      'https://images.unsplash.com/photo-1515823064-d6e0c04616a7?auto=format&fit=crop&w=800&h=800&q=75',
      NULL
    ),
    (
      'seafood-bakar-teh-nia',
      'ikan bakar sambal kecap',
      'https://images.unsplash.com/photo-1519708227418-c8fd9a32b7a2?auto=format&fit=crop&w=800&h=800&q=75',
      'https://images.unsplash.com/photo-1519708227418-c8fd9a32b7a2?auto=format&fit=crop&w=800&h=800&q=75'
    ),
    (
      'seafood-bakar-teh-nia',
      'cumi saus padang',
      'https://images.unsplash.com/photo-1565680018434-b513d5e5fd47?auto=format&fit=crop&w=800&h=800&q=75',
      'https://images.unsplash.com/photo-1565680018434-b513d5e5fd47?auto=format&fit=crop&w=800&h=800&q=75'
    ),
    (
      'seafood-bakar-teh-nia',
      'paket seafood 2 orang',
      'https://images.unsplash.com/photo-1559339352-11d035aa65de?auto=format&fit=crop&w=800&h=800&q=75',
      'https://images.unsplash.com/photo-1559339352-11d035aa65de?auto=format&fit=crop&w=800&h=800&q=75'
    ),
    (
      'seafood-bakar-teh-nia',
      'nasi putih',
      'https://images.unsplash.com/photo-1536304993881-ff6e9eefa2a6?auto=format&fit=crop&w=800&h=800&q=75',
      'https://images.unsplash.com/photo-1536304993881-ff6e9eefa2a6?auto=format&fit=crop&w=800&h=800&q=75'
    ),
    (
      'seafood-bakar-teh-nia',
      'es kelapa muda',
      'https://images.unsplash.com/photo-1536657464919-892534f60d6e?auto=format&fit=crop&w=800&h=800&q=75',
      'https://images.unsplash.com/photo-1536657464919-892534f60d6e?auto=format&fit=crop&w=800&h=800&q=75'
    ),
    (
      'dapur-nasi-liwet-bu-euis',
      'nasi liwet ayam komplit',
      'https://images.unsplash.com/photo-1596560548464-f010549b84d7?auto=format&fit=crop&w=800&h=800&q=75',
      'https://images.unsplash.com/photo-1596560548464-f010549b84d7?auto=format&fit=crop&w=800&h=800&q=75'
    ),
    (
      'dapur-nasi-liwet-bu-euis',
      'nasi liwet telur asin',
      'https://images.unsplash.com/photo-1512058564366-18510be2db19?auto=format&fit=crop&w=800&h=800&q=75',
      'https://images.unsplash.com/photo-1512058564366-18510be2db19?auto=format&fit=crop&w=800&h=800&q=75'
    ),
    (
      'dapur-nasi-liwet-bu-euis',
      'ayam goreng serundeng',
      'https://images.unsplash.com/photo-1626082927389-6cd097cdc6ec?auto=format&fit=crop&w=800&h=800&q=75',
      'https://images.unsplash.com/photo-1626082927389-6cd097cdc6ec?auto=format&fit=crop&w=800&h=800&q=75'
    ),
    (
      'dapur-nasi-liwet-bu-euis',
      'tahu tempe goreng',
      'https://images.unsplash.com/photo-1540189549336-e6e99c3679fe?auto=format&fit=crop&w=800&h=800&q=75',
      'https://images.unsplash.com/photo-1540189549336-e6e99c3679fe?auto=format&fit=crop&w=800&h=800&q=75'
    ),
    (
      'dapur-nasi-liwet-bu-euis',
      'es teh manis',
      'https://images.unsplash.com/photo-1499638673689-79a0b5115d87?auto=format&fit=crop&w=800&h=800&q=75',
      'https://images.unsplash.com/photo-1499638673689-79a0b5115d87?auto=format&fit=crop&w=800&h=800&q=75'
    ),
    (
      'smoothie-salad-hijau',
      'smoothie mangga pisang',
      'https://images.unsplash.com/photo-1638176066666-ffb2f013c7dd?auto=format&fit=crop&w=800&h=800&q=75',
      'https://images.unsplash.com/photo-1638176066666-ffb2f013c7dd?auto=format&fit=crop&w=800&h=800&q=75'
    ),
    (
      'smoothie-salad-hijau',
      'smoothie berry mix',
      'https://images.unsplash.com/photo-1553530666-ba11a7da3888?auto=format&fit=crop&w=800&h=800&q=75',
      'https://images.unsplash.com/photo-1553530666-ba11a7da3888?auto=format&fit=crop&w=800&h=800&q=75'
    ),
    (
      'smoothie-salad-hijau',
      'salad sayur ayam panggang',
      'https://images.unsplash.com/photo-1546069901-ba9599a7e63c?auto=format&fit=crop&w=800&h=800&q=75',
      'https://images.unsplash.com/photo-1546069901-ba9599a7e63c?auto=format&fit=crop&w=800&h=800&q=75'
    ),
    (
      'smoothie-salad-hijau',
      'jus detox hijau',
      'https://images.unsplash.com/photo-1610970881699-44a5587cabec?auto=format&fit=crop&w=800&h=800&q=75',
      'https://images.unsplash.com/photo-1610970881699-44a5587cabec?auto=format&fit=crop&w=800&h=800&q=75'
    ),
    (
      'smoothie-salad-hijau',
      'granola bowl',
      'https://images.unsplash.com/photo-1494597564530-871f2b93ac55?auto=format&fit=crop&w=800&h=800&q=75',
      'https://images.unsplash.com/photo-1494597564530-871f2b93ac55?auto=format&fit=crop&w=800&h=800&q=75'
    )
)
UPDATE public.products AS p
SET
  foto_url = media.foto_url,
  updated_at = now()
FROM public.stores AS s, media
WHERE p.store_id = s.id
  AND s.slug = media.store_slug
  AND lower(btrim(p.nama)) = media.product_name
  AND (
    p.foto_url IS NULL OR btrim(p.foto_url) = '' OR p.foto_url ILIKE '%placehold.co/%'
    OR p.foto_url = 'dish-showcase.svg'
    OR p.foto_url = media.seeded_foto_url
  )
  AND p.foto_url IS DISTINCT FROM media.foto_url;

COMMIT;
