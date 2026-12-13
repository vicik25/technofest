# FINDINEER Frontend Design System — Bold Culinary, Balanced Edition

## 1. Brand Identity
**FINDINEER** (*Find. Dine. Pioneer.*) is a culinary marketplace web application built to help customers discover local food stalls, restaurants, cafes, snacks, and foodcourts without forced login, and to empower local culinary MSMEs with storefront management, POS cashier operations, HPP profit reporting, and business simulation.

---

## 2. Approved Color Palette (`frontend/css/global.css`)

| Token | Hex | Visual Role & Distribution |
|---|---|---|
| `--cream` / `--cream-card` | `#FFF3DF` / `#FFF8EC` | Dominant canvas & card surfaces (~50%) |
| `--tomato` | `#D93632` | Hero backdrop, primary CTAs, editorial accents (~25%) |
| `--ink` | `#292521` | Primary typography, Neo-Brutalist outlines, dark nav rail (~15%) |
| `--butter` | `#F5C94D` | Highlights, active navigation pills, collectible accents (~10%) |
| `--sand` | `#E8DDCC` | Secondary inset wells, table headers, subtle containers |

### Controlled Surface Shadows
- **Cream / Sand surfaces**: Ink Brown (`4px 4px 0 #292521`)
- **Tomato Red elements**: Burgundy (`4px 4px 0 #6E1614`)
- **Butter Yellow elements**: Burnt Orange (`4px 4px 0 #A85E12`)

---

## 3. Typography
- **Display & Headings (`--font-heading`)**: `'Space Grotesk'`
- **UI Body (`--font-sans`)**: `'Plus Jakarta Sans'`
- **Codes & Currency (`--font-mono`)**: `'JetBrains Mono'`

---

## 4. Responsive Architecture & Motion
- **Desktop (`1440×900`)**, **Tablet (`<= 1120px`)**, and **Mobile (`<= 860px` & `<= 640px`)** first-class layouts.
- Floating mobile bottom dock on Public, Merchant, and Admin shells.
- Purposeful motion in `frontend/css/motion.css` with full `@media (prefers-reduced-motion: reduce)` and manual Play/Pause hero control.
- Fast, distraction-free POS cashier interactions without slowing down order completion.
