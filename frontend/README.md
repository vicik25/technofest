# FINDINEER Frontend

Vanilla HTML/CSS/ES-Module Single Page Application (SPA) for **FINDINEER** (*Find. Dine. Pioneer.*), a culinary MSME marketplace, POS terminal, HPP profit reporting dashboard, and business simulation suite.

## Directory Structure

```text
frontend/
├── index.html                        # Application entry point
├── firebase-messaging-sw.js          # Firebase Cloud Messaging service worker
├── DESIGN_SYSTEM.md                  # Bold Culinary Balanced Edition design tokens & rules
├── README.md                         # Frontend architecture & integration documentation
├── assets/
│   ├── fonts/                        # Font licensing & typography documentation
│   ├── icons/                        # Brand mark SVG icon
│   └── images/                       # Culinary SVG showcase artwork
├── css/
│   ├── global.css                    # Brand palette, typography scale, buttons, forms, panels
│   ├── layout.css                    # Public, Merchant, POS & Admin responsive grid shells
│   ├── components.css                # Cards, uploaders, tables, Kanban, modals, skeletons
│   └── motion.css                    # Purposeful transitions, hero stage, reduced-motion rules
└── js/
    ├── app.js                        # Clean URL router, global event delegation, modal orchestration
    ├── state.js                      # Reactive state store + localStorage persistence
    ├── seedData.js                   # Deterministic local demo dataset (fallback when Supabase unconfigured)
    ├── utils.js                      # WA normalization, Maps validation, image compression, media resolution
    ├── icons.js                      # Structural line-art SVG icon set
    ├── foodArt.js                    # Bold-ink culinary SVG illustrations
    ├── qr.js                         # Pure-JS deterministic QR code generator (SVG/DataURL)
    ├── services/
    │   ├── apiAdapter.js             # Unified frontend-to-backend adapter (live Supabase / demo fallback)
    │   ├── liveBackend.js            # Supabase cache, RPC invocations, storage uploads & Realtime channels
    │   ├── push.js                   # Web Push registration (FCM + Browser Notification fallback)
    │   └── firebaseConfig.js         # Firebase Web App credentials placeholder
    ├── components/
    │   ├── shell.js                  # Public, Merchant, Admin shells & mobile docks
    │   ├── cards.js                  # Store cards, venue cards, menu cards, logo-fallback banners
    │   ├── charts.js                 # Pure-SVG charts (Online vs POS, Hourly, Sensitivity, Scenarios)
    │   └── feedback.js               # Loading skeletons, empty/error states, honest media uploaders
    └── pages/
        ├── homePage.js               # Public landing page (/)
        ├── marketplacePage.js        # Customer marketplace (/kedai)
        ├── venuePage.js               # Foodcourt / Pujasera detail (/foodcourt/:slug)
        ├── storeDetailPage.js        # Store detail, menu, reviews & cart (/kedai/:slug)
        ├── productDetailModal.js     # Product detail modal
        ├── authPage.js               # Login & Registration (/masuk, /daftar)
        ├── profilePage.js            # User profile, preferences & role switch (/akun)
        ├── cartCheckoutPage.js       # Cart & Checkout (/keranjang)
        ├── ordersPage.js             # Customer orders, proof upload, QR & reviews (/pesanan)
        ├── merchantGuard.js          # Merchant/Store Owner role & store verification guard
        ├── merchantSetupPage.js      # Owner 2-step store registration (/owner/setup)
        ├── merchantDashboardPage.js  # Owner overview & Business Simulation preview (/owner)
        ├── merchantProductsPage.js   # Owner products, stock & HPP management (/owner/produk)
        ├── merchantOrdersPage.js     # Owner Kanban orders & quick messages (/owner/pesanan)
        ├── merchantReportsPage.js   # Owner sales/HPP profit reports & expenses (/owner/laporan)
        ├── merchantSettingsPage.js   # Owner store, logo/banner, payment, table & PIN settings (/owner/pengaturan)
        ├── simulationPage.js         # Dedicated Business Simulation page (/owner/simulasi)
        ├── posPage.js                # PIN-locked Cashier / POS terminal (/kasir)
        └── adminPage.js              # Platform Admin dashboard (/admin)
```

## Running Locally

VS Code Live Server is a static file server and cannot rewrite clean application routes such as `/owner/produk` to the SPA entry point. It can serve the frontend assets, but direct route access and refresh will return 404. Use the included local development server for complete clean URL behavior:

```bash
node dev-server.cjs
# Open http://127.0.0.1:8000/
```

The server uses Node.js built-ins, serves the repository root (so `backend/config.js` and `backend/api.js` resolve in live mode), and falls back to `frontend/index.html` for application routes. Production hosting needs an equivalent SPA rewrite to that entry point. Old hash routes and English paths are normalized to their clean URL equivalents.

The checked-in `frontend/index.html` enables demo controls and local fallback for development. Demo quick-login uses seeded Supabase demo accounts while live mode is connected; if Supabase is unavailable, the app uses the local demo database in `localStorage`. Set `FINDINEER_ENABLE_DEMO_TOOLS` and `FINDINEER_ALLOW_DEMO_FALLBACK` to `false` before deploying a production build, and remove or disable seeded demo accounts in Supabase.

## Backend Integration Notes

- **Store Tables**: Per `backend/supabase/16_disable_foodcourt_tables.sql`, foodcourt tables (`store_tables` with `venue_id IS NOT NULL`) are disabled (`aktif = false`), so customer table selection applies only to standalone stores (`venue_id IS NULL`) with `pakai_nomor_meja = true` via `syncStoreTables`.
- **Notifications**: Individual notifications can be marked read via `markNotificationRead`, and all unread notifications via batch query.
- **Business Simulation**: Uses `fetchOwnerProducts` (HPP), `fetchExpenses` / `getReport` (operational expenses), and `getProductAvgVolume` (30-day average sales volume) where available, clearly distinguishing saved backend metrics from user assumptions.
