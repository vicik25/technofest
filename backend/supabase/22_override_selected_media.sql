-- Apply the exact media URLs requested for selected demo stores and products.

BEGIN;

WITH media (slug, logo_url, foto_url) AS (
  VALUES
    (
      'kopi-senja',
      'https://encrypted-tbn0.gstatic.com/images?q=tbn:ANd9GcSEpafWkRxpHw-dttZVvlLOJWuV0PsMOAnWXGqLfQtXHGLjSJkj60wXuFXg&s=10',
      'https://assets.ngopi-ngopi.com/senja-coffee-pakuwon-mall-jogja/1.jpg'
    ),
    (
      'warung-ayam-geprek-pesisir',
      'https://encrypted-tbn0.gstatic.com/images?q=tbn:ANd9GcRCHJEwp-hs75yvTRRlFiJIbZdHWcSn0MfSMWYHFZHRnQ&s=10',
      'https://encrypted-tbn0.gstatic.com/images?q=tbn:ANd9GcQpsxilAobMots6Si7eSvFtX9viz0y3_xTjneSfuj-SyA&s=10'
    ),
    (
      'seafood-bakar-teh-nia',
      'https://encrypted-tbn0.gstatic.com/images?q=tbn:ANd9GcT6LIqWkwg_j5ZuPRKXu-z1L1PU49oDvqe8t3zgKlUk9A&s=10',
      NULL
    ),
    (
      'dapur-nasi-liwet-bu-euis',
      'https://encrypted-tbn0.gstatic.com/images?q=tbn:ANd9GcQQJNGSnjtTalCSoh46I14Q9VAAPs8gDTl2mEEAXFoLEQ&s=10',
      'https://encrypted-tbn0.gstatic.com/images?q=tbn:ANd9GcT679uAPEeR6-W0F_DbA61Ws4c8v6nAnuz0knqZRF7Nlw&s=10'
    ),
    (
      'smoothie-salad-hijau',
      'https://encrypted-tbn0.gstatic.com/images?q=tbn:ANd9GcTlpTVUE6oYXo9BnoVAgdp9pG-V98zYm_ol9O2aefMUVQ&s=10',
      'https://encrypted-tbn0.gstatic.com/images?q=tbn:ANd9GcSwop59wdfGZMbr57CjJLzJR9bYz8ZvjxEM7NBGXTq48A&s=10'
    )
)
UPDATE public.stores AS s
SET
  logo_url = media.logo_url,
  foto_url = COALESCE(media.foto_url, s.foto_url),
  updated_at = now()
FROM media
WHERE s.slug = media.slug
  AND (
    s.logo_url IS DISTINCT FROM media.logo_url
    OR (
      media.foto_url IS NOT NULL
      AND s.foto_url IS DISTINCT FROM media.foto_url
    )
  );

WITH media (store_slug, product_name, foto_url) AS (
  VALUES
    (
      'warung-ayam-geprek-pesisir',
      'ayam geprek original',
      'https://encrypted-tbn0.gstatic.com/images?q=tbn:ANd9GcQx2KfDA8oOKCGNwBcU2xlEQ22phocOD0RFizg1uZ_Znw&s'
    ),
    (
      'warung-ayam-geprek-pesisir',
      'tempe goreng',
      'https://encrypted-tbn0.gstatic.com/images?q=tbn:ANd9GcQ4nDYeUxHYnWGvRt7x_psMJ87m7v6b-J5ZQkb4Nm3LQQ&s=10'
    ),
    (
      'seafood-bakar-teh-nia',
      'es kelapa muda',
      'https://encrypted-tbn0.gstatic.com/images?q=tbn:ANd9GcT0nzKFBvG_AkzGkwCErlH7cKIIRTQ7cSCnGFHcszOztQ&s=10'
    ),
    (
      'seafood-bakar-teh-nia',
      'paket seafood 2 orang',
      'https://encrypted-tbn0.gstatic.com/images?q=tbn:ANd9GcQDRZ-vgw3HV4tGa7l2MHbt07S5PaGZY-_0koKoFlYRIQ&s=10'
    ),
    (
      'seafood-bakar-teh-nia',
      'ikan bakar sambal kecap',
      'https://encrypted-tbn0.gstatic.com/images?q=tbn:ANd9GcTDtzeVvFr3ogKwP3vAtvV1LLqnA7fqvpa-NHQktW-L2A&s=10'
    ),
    (
      'seafood-bakar-teh-nia',
      'cumi saus padang',
      'https://encrypted-tbn0.gstatic.com/images?q=tbn:ANd9GcQhhduwbM46FJQLHsX5dFwJiMcL38WUZjYk-4Ie5h6u-A&s=10'
    ),
    (
      'dapur-nasi-liwet-bu-euis',
      'ayam goreng serundeng',
      'https://encrypted-tbn0.gstatic.com/images?q=tbn:ANd9GcRk8pihTXUdbhWyJkYHVJA3Ydb86zg3OzRdQzG7BeGX5w&s=10'
    ),
    (
      'dapur-nasi-liwet-bu-euis',
      'tahu tempe goreng',
      'https://encrypted-tbn0.gstatic.com/images?q=tbn:ANd9GcTOt-ZTqvg_5kM7M33PNJwzSlV-q5UeLFShafFRcar4Sw&s=10'
    ),
    (
      'dapur-nasi-liwet-bu-euis',
      'nasi liwet ayam komplit',
      'https://encrypted-tbn0.gstatic.com/images?q=tbn:ANd9GcSGOhhOUk1dnCQk8jp5-JzSoAYKBSoq0DhAKYjR5DPCJg&s=10'
    ),
    (
      'dapur-nasi-liwet-bu-euis',
      'nasi liwet telur asin',
      'https://encrypted-tbn0.gstatic.com/images?q=tbn:ANd9GcRghYClhyqHqfWWZYVQUxB8cFYRF4X9fCLP__S6LFPt3g&s=10'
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
  AND p.foto_url IS DISTINCT FROM media.foto_url;

COMMIT;
