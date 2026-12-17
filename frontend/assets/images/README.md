# FINDINEER Culinary Illustration & Media Assets

## Brand Identity
- `brand-logo.png`: Storefront mark displayed in the browser tab, public navigation and loading headers, login page, and owner sidebar.

## Original Vector Food Art
- `dish-showcase.svg`: Reference triptych of the FINDINEER Neo-Brutalist bold-ink illustration language (`#FAF0DA`, `#DF1E1A`, `#F7B917`, `#5EC3EC`, `#FB84B3`, `#59CCA3`, `#141414`).
- Production inline SVG artwork for store fallback illustrations, animated 4-act Hero food assembly stacks, and takeaway box animations are exported from `frontend/js/foodArt.js` (`FOOD_ART`, `HERO_STACK_LAYERS`, `HERO_TAKEAWAY_BOX`) to render cleanly with zero external CDN failures.

## Uploaded Store, Menu & Payment Proof Photos
- Merchant logos, store banners, product photos, QRIS images, and customer payment proof screenshots are uploaded client-side, resized, and compressed (`< 2 MB` WebP/JPEG target) via `processImageUpload()` in `frontend/js/utils.js`.
- Seeded demo stores cleanly use SVG food illustrations + monogram badges rather than external copyrighted photos or stock placeholders.
