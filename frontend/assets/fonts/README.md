# FINDINEER Typography Assets

## Active Webfont Stack
Loaded in `frontend/index.html` via Google Fonts:
1. **`Space Grotesk`** (weights `600`, `700`) — Headings, section displays, KPI values, store names (`--font-heading`).
2. **`Plus Jakarta Sans`** (weights `400`, `500`, `600`, `700`, `800`) — Body copy, labels, navigation, form controls (`--font-sans`).
3. **`JetBrains Mono`** (weights `500`, `600`, `700`) — Collectible card index tags (`#001`), order codes (`#FN-...`), queue tags (`A-01`), prices, and timestamps (`--font-mono`).

## Licensing & Self-Hosting Note
- All three typefaces are open-source under the **SIL Open Font License 1.1**.
- System font fallbacks (`system-ui`, `-apple-system`, `Segoe UI`, `ui-monospace`) are configured in `frontend/css/global.css` so offline or sandboxed environments remain crisp and legible.
- To bundle WOFF2 files locally for strict air-gapped deployments, drop `*.woff2` files in this directory and declare `@font-face` rules before `global.css`.
