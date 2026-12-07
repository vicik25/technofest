# FINDINEER Frontend Design System

## 1. Visual Direction & Philosophy
FINDINEER combines **Red-Led Neo-Brutalism**, **Playful Bold-Ink Culinary Illustration**, and **Editorial Manga Structuring** across four distinct experience modes inside one cohesive SPA (`frontend/index.html`):
1. **Customer-Facing Marketplace** (`/`, `/kedai`, `/venue/:slug`, `/store/:slug`, `/checkout`, `/orders`, `/account`)
2. **Merchant Dashboard** (`/owner/setup`, `/owner/dashboard`, `/owner/products`, `/owner/orders`, `/owner/reports`, `/owner/simulation`, `/owner/settings`)
3. **Cashier / POS Terminal** (`/pos` — PIN-locked with owner-password exit)
4. **Admin Platform Dashboard** (`/admin/stores`)

Key visual discipline rules:
- **Zero sterile white voids**: Dominant surfaces use warm cream paper (`#FAF0DA`) and ivory cards (`#FFF9EB`) instead of pure `#FFFFFF` so thick `#141414` ink outlines feel warm, appetizing, and cohesive across customer & merchant views.
- **Controlled accent saturation**: Crimson red (`#DF1E1A`) leads hero branding and primary CTAs; golden amber (`#F7B917`) highlights collectible badges, active nav pills, and merchant actions; sky blue (`#5EC3EC`), mint (`#59CCA3`), coral (`#FB84B3`), and lavender (`#9A7EF6`) differentiate collectible card tiers and Kanban/KPI semantics without turning into rainbow noise.

---

## 2. Color Tokens (`frontend/css/global.css`)

### Surfaces & Ink
| Token | Hex Value | Purpose |
|---|---|---|
| `--paper-bg` | `#FAF0DA` | Global warm-cream viewport canvas |
| `--paper-card` | `#FFF9EB` | Primary elevated cards, panels, modals, toasts |
| `--paper-well` | `#F2E4C8` | Secondary inset wells, Kanban columns, table headers |
| `--ink` | `#141414` | Primary headings, body text, comic-ink outlines |
| `--ink-muted` | `#454A57` | Secondary descriptions & subtitles |
| `--ink-soft` | `#6D7382` | Captions, metadata, helper hints |
| `--border-line` | `#D4CEBF` | Subtle horizontal dividers & table cell borders |
| `--navy-rail` | `#17171C` | Persistent dark sidebar (Merchant) & topbars (POS / Admin) |

### Brand & Pop Accents
| Token | Hex Value | Semantic Role |
|---|---|---|
| `--brand-red` (`--cobalt`) | `#DF1E1A` | Primary Hero backdrop, primary CTAs, editorial chapter numbers |
| `--brand-red-hover` | `#C41814` | Hover state on primary buttons |
| `--brand-red-deep` | `#A6100D` | High-contrast alert/red text |
| `--brand-red-soft` | `#FFE5E4` | Soft red highlight banner / selected table rows |
| `--pop-yellow` | `#F7B917` | Collectible main-dish frames, active nav pills, hero highlights |
| `--pop-sky` | `#5EC3EC` | Collectible drink frames, combo screens, Confirmed status header |
| `--pop-coral` | `#FB84B3` | Collectible snack frames |
| `--pop-mint` | `#59CCA3` | Success badges, Ready Kanban header, dine-in available tables |
| `--pop-lavender` | `#9A7EF6` | Foodcourt venue badges & Preparing Kanban header |

---

## 3. Typography Scale & Fonts
Loaded via Google Fonts in `frontend/index.html` (`SIL Open Font License 1.1`), documented in `frontend/assets/fonts/README.md`:
- **Display & Headings (`--font-heading`)**: `'Space Grotesk', system-ui, sans-serif` (`letter-spacing: -0.025em`)
- **UI Body & Labels (`--font-sans`)**: `'Plus Jakarta Sans', system-ui, sans-serif`
- **Codes, Dex Numbers & Currency Stamps (`--font-mono`)**: `'JetBrains Mono', ui-monospace, monospace`

Fluid scale tokens:
- `--text-hero`: `clamp(2.25rem, 3.8vw, 3.35rem)`
- `--text-page`: `clamp(1.65rem, 2.4vw, 2.15rem)`
- `--text-section`: `clamp(1.28rem, 1.8vw, 1.55rem)`
- `--text-card`: `1.0625rem`
- `--text-body`: `1rem`
- `--text-meta`: `0.875rem`
- `--text-label`: `0.75rem`

---

## 4. Borders, Radii & Neo-Brutalist Elevation
- `--border-brutal`: `2.5px solid #141414` (hero cards, store hero, topbar/dock anchors, modals)
- `--border-subtle`: `2px solid #141414` (standard panels, KPI cards, inputs, tables, buttons)
- Hard Ink Offset Shadows (zero blurred generic gray drop-shadows):
  - `--shadow-brutal-xs`: `2px 3px 0 #141414`
  - `--shadow-brutal-sm`: `4px 4px 0 #141414`
  - `--shadow-brutal-md`: `5px 6px 0 #141414`
  - `--shadow-float`: `7px 8px 0 #141414`
- Radii: `--radius-sm` (`8px`), `--radius-md` (`12px`), `--radius-lg` (`16px`), `--radius-xl` (`22px`), `--radius-pill` (`999px`).

---

## 5. Layout Shells & Responsive Breakpoints (`frontend/css/layout.css`)
- **Desktop Reference**: `1440×900` (`--container-max: 1220px`, `--header-h: 72px`, Merchant `--sidebar-w: 252px`).
- **`<= 1120px`**: Hero 2-column grid stacks cleanly; 3-col collectible store grid shifts to 2 columns; all split workspaces (`.products-split`, `.simulation-split`, `.settings-split`, `.merchant-2col`, `.pos-workspace`, `.admin-split`, `.store-split`, `.checkout-split`) collapse cleanly to `minmax(0, 1fr)` to prevent child table overflow.
- **`<= 860px`**: Desktop `.header-nav` and `.merchant-sidebar` tuck away; floating `.mobile-dock` activates at `bottom: 12px` across Public (including `Akun` -> `#/account` & dynamic `Tas`), Merchant (`Ringkas`, `Menu`, `Pesanan/Simulasi`, `Laporan`, `Akun`), and Admin (`Verifikasi`, `Ulasan`, `Toko`, `Pujasera`, `Akun`). Order Kanban switches from 4-column horizontal grid to interactive `.kanban-mobile-tabs`.
- **`<= 640px` (Mobile Reference `393×852`)**: Compact single-row topbars with flexible wrapping height (`min-height` instead of clipping fixed heights), 1-column collectible/menu cards, 2-column compact KPI grids, full-width scrollable `.tab-strip`, and single-pill `.toast-stack` positioned cleanly above the mobile bottom dock (`bottom: 86px`, and `bottom: 24px` desktop) so header controls remain unobstructed.

---

## 6. Signature Components & Assets
- **Animated 3-Screen Red Hero Stage (`publicViews.js`, `motion.css`)**: Three interactive mobile mockups showcasing `1. Rakit Menu` (layer snap stack), `2. Paket Hemat` (sky combo slide-in), `3. Radar Meja` (halftone radar + drop pins), and `4. Siap Ambil` (takeaway box pop).
- **Collectible Store Cards (`.cc-card`)**: Color-framed dex cards (`#001`–`#010`) with scoped `.cc-logo-monogram` (`position: absolute` strictly inside `.cc-art-frame` and inline-flex/grid elsewhere), mode tags (`PRE-ORDER`, `DINE-IN`, `TAKE AWAY`), and bold-ink `foodArt.js` vector cuisine illustrations.
- **Playful Collectible Menu Grid (`.menu-card`)**: Dual-zone desktop cards (illustrated tint top + quick `+` action, warm cream bottom info zone) adapting to compact horizontal rows on `< 640px` mobile.
- **Pure-SVG Charts & QR Codes**: `views/components.js` (`renderOnlineVsPosChart`, `renderHourlyChart`, `renderSensitivityChart` with `.chart-bar-anim` grow-in) and `js/qr.js` (`renderQrSvg`) operate completely offline without chart or canvas libraries.
- **Assets Folder Structure**:
  - `frontend/assets/icons/brand-mark.svg` + `README.md`
  - `frontend/assets/images/dish-showcase.svg` + `README.md`
  - `frontend/assets/fonts/README.md`

---

## 7. Motion & Accessibility (`frontend/css/motion.css`)
- **Choreographed Animations**: `phone-enter-*`, `layer-snap-1..5`, `slide-in-side-l/r`, `radar-ping`, `pin-drop`, `box-arrive`, `card-reveal-pop`, `page-enter-slide`, `modal-pop-in`, `toast-slide-in`, and `bar-grow-y`.
- **Accessibility**: `:focus-visible` `2.5px solid #DF1E1A`, accessible contrast across cream (`#FFF9EB`) & crimson surfaces, Pause/Play control on Hero animation, and comprehensive `@media (prefers-reduced-motion: reduce)` reset disabling transforms and animations.
