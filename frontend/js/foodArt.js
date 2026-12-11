/**
 * foodArt.js — Original bold-ink cartoon food illustrations & animated hero layers.
 * Strictly original culinary graphics (no copyrighted characters or Pokémon assets),
 * matching the thick-outline Neo-Brutalist cartoon style from the visual references.
 */

const INK = "#141414";

export const FOOD_ART = {
  // 1. Crispy Ayam Geprek / Main Rice Dish
  main: `
    <svg viewBox="0 0 120 100" width="96" height="80" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
      <ellipse cx="60" cy="83" rx="44" ry="8" fill="#141414" opacity="0.14"/>
      <path d="M18 54 C18 76, 36 82, 60 82 C84 82, 102 76, 102 54 Z" fill="#FFFFFF" stroke="${INK}" stroke-width="3.2" stroke-linejoin="round"/>
      <ellipse cx="60" cy="54" rx="42" ry="12" fill="#FFF3D1" stroke="${INK}" stroke-width="3.2"/>
      <path d="M32 51 C32 41, 45 36, 56 41 C65 34, 84 37, 86 50 C88 57, 74 61, 58 60 C42 61, 30 57, 32 51 Z" fill="#F6A428" stroke="${INK}" stroke-width="3" stroke-linejoin="round"/>
      <path d="M46 46 C52 40, 66 41, 70 48 C65 53, 50 53, 46 46 Z" fill="#E3261F" stroke="${INK}" stroke-width="2.4"/>
      <circle cx="38" cy="54" r="5" fill="#59CCA3" stroke="${INK}" stroke-width="2.2"/>
      <circle cx="80" cy="53" r="4.5" fill="#59CCA3" stroke="${INK}" stroke-width="2.2"/>
      <path d="M46 28 Q43 22 47 17 M60 25 Q57 19 61 14 M74 28 Q71 22 75 17" stroke="${INK}" stroke-width="2.4" stroke-linecap="round"/>
    </svg>
  `,

  // 2. Steaming Noodle / Bakso Bowl (Echoing food-menu & video aesthetic)
  bowl: `
    <svg viewBox="0 0 120 100" width="96" height="80" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
      <ellipse cx="60" cy="85" rx="40" ry="7" fill="#141414" opacity="0.14"/>
      <path d="M22 48 C22 72, 36 82, 60 82 C84 82, 98 72, 98 48 Z" fill="#DF1E1A" stroke="${INK}" stroke-width="3.2" stroke-linejoin="round"/>
      <path d="M24 58 H96" stroke="#FFFFFF" stroke-width="3.2"/>
      <ellipse cx="60" cy="48" rx="38" ry="11" fill="#F9D94C" stroke="${INK}" stroke-width="3.2"/>
      <circle cx="48" cy="48" r="7" fill="#C97F4E" stroke="${INK}" stroke-width="2.5"/>
      <circle cx="67" cy="49" r="6.5" fill="#C97F4E" stroke="${INK}" stroke-width="2.5"/>
      <path d="M35 46 C42 42, 52 44, 56 47" stroke="${INK}" stroke-width="2.2" stroke-linecap="round"/>
      <path d="M74 44 L98 16 M80 46 L104 22" stroke="${INK}" stroke-width="3.2" stroke-linecap="round"/>
      <path d="M44 28 Q41 21 45 15 M58 26 Q55 19 59 13" stroke="${INK}" stroke-width="2.4" stroke-linecap="round"/>
    </svg>
  `,

  // 3. Iced Coffee / Tea Cup
  drink: `
    <svg viewBox="0 0 120 100" width="92" height="80" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
      <ellipse cx="60" cy="87" rx="28" ry="6" fill="#141414" opacity="0.14"/>
      <path d="M62 28 L72 10 L82 10" stroke="${INK}" stroke-width="3.5" stroke-linecap="round" stroke-linejoin="round"/>
      <path d="M36 32 L43 84 C43 86, 77 86, 77 84 L84 32 Z" fill="#FFFFFF" stroke="${INK}" stroke-width="3.2" stroke-linejoin="round"/>
      <path d="M39 48 L43 84 C43 86, 77 86, 77 84 L81 48 Z" fill="#C87E45" stroke="${INK}" stroke-width="2.8" stroke-linejoin="round"/>
      <rect x="47" y="42" width="11" height="11" rx="2" transform="rotate(-10 47 42)" fill="#D9F4FF" stroke="${INK}" stroke-width="2.2"/>
      <rect x="63" y="45" width="11" height="11" rx="2" transform="rotate(12 63 45)" fill="#D9F4FF" stroke="${INK}" stroke-width="2.2"/>
      <path d="M32 32 C32 25, 88 25, 88 32 Z" fill="#5EC3EC" stroke="${INK}" stroke-width="3.2" stroke-linejoin="round"/>
      <rect x="44" y="59" width="32" height="14" rx="4" fill="#F8D548" stroke="${INK}" stroke-width="2.2"/>
    </svg>
  `,

  // 4. Snack / Pastry / Martabak / Taco
  snack: `
    <svg viewBox="0 0 120 100" width="96" height="80" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
      <ellipse cx="60" cy="84" rx="40" ry="7" fill="#141414" opacity="0.14"/>
      <path d="M22 66 C22 40, 44 26, 66 28 C88 30, 100 48, 96 72 C72 78, 42 78, 22 66 Z" fill="#F8D548" stroke="${INK}" stroke-width="3.2" stroke-linejoin="round"/>
      <path d="M26 52 C34 36, 54 24, 72 28 C84 30, 92 40, 94 52 C74 44, 46 46, 26 52 Z" fill="#59CCA3" stroke="${INK}" stroke-width="2.8" stroke-linejoin="round"/>
      <path d="M32 44 C42 30, 62 24, 78 32" stroke="#DF1E1A" stroke-width="4" stroke-linecap="round"/>
      <circle cx="48" cy="60" r="2.2" fill="${INK}"/>
      <circle cx="62" cy="64" r="2.2" fill="${INK}"/>
      <circle cx="76" cy="59" r="2.2" fill="${INK}"/>
      <circle cx="55" cy="54" r="2.2" fill="${INK}"/>
    </svg>
  `,
};

/**
 * 5-Layer Exploded Dish Assembly for Center Hero Screen (Video Act 1 & 2)
 */
export const HERO_STACK_LAYERS = [
  // Layer 1: Top Golden Bun / Crown
  `<svg viewBox="0 0 120 34" width="112" height="32" fill="none"><path d="M14 28 C14 10, 106 10, 106 28 Z" fill="#F7B917" stroke="${INK}" stroke-width="3.2" stroke-linejoin="round"/><circle cx="42" cy="18" r="2" fill="#FFF8EC"/><circle cx="62" cy="14" r="2" fill="#FFF8EC"/><circle cx="80" cy="19" r="2" fill="#FFF8EC"/></svg>`,
  // Layer 2: Fresh Green Greens
  `<svg viewBox="0 0 120 22" width="112" height="20" fill="none"><path d="M12 11 Q24 3 36 11 T60 11 T84 11 T108 11 Q96 20 84 13 T60 13 T36 13 T12 11 Z" fill="#59CCA3" stroke="${INK}" stroke-width="2.8" stroke-linejoin="round"/></svg>`,
  // Layer 3: Melted Cheese / Sambal
  `<svg viewBox="0 0 120 20" width="112" height="19" fill="none"><path d="M14 6 H106 L96 16 L80 10 L62 18 L44 10 L24 16 Z" fill="#F8D548" stroke="${INK}" stroke-width="2.8" stroke-linejoin="round"/></svg>`,
  // Layer 4: Crispy Patty / Ayam Geprek
  `<svg viewBox="0 0 120 24" width="112" height="22" fill="none"><rect x="14" y="4" width="92" height="16" rx="8" fill="#DF1E1A" stroke="${INK}" stroke-width="3"/><path d="M24 12 H96" stroke="#141414" stroke-width="2" stroke-dasharray="6 6"/></svg>`,
  // Layer 5: Bottom Bun / Base
  `<svg viewBox="0 0 120 24" width="112" height="22" fill="none"><path d="M16 4 H104 L100 18 C100 21, 20 21, 20 18 Z" fill="#F7B917" stroke="${INK}" stroke-width="3.2" stroke-linejoin="round"/></svg>`,
];

export const HERO_TAKEAWAY_BOX = `
  <svg viewBox="0 0 140 110" width="128" height="100" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
    <path d="M24 44 L44 16 H118 L98 44 Z" fill="#FFF8EC" stroke="${INK}" stroke-width="3" stroke-linejoin="round"/>
    <rect x="24" y="44" width="74" height="48" rx="4" fill="#FFFFFF" stroke="${INK}" stroke-width="3.2"/>
    <path d="M98 44 L118 32 V78 L98 92 Z" fill="#F4EAD5" stroke="${INK}" stroke-width="3.2" stroke-linejoin="round"/>
    <circle cx="61" cy="68" r="14" fill="#F7B917" stroke="${INK}" stroke-width="2.6"/>
    <path d="M55 68 L60 73 L69 63" stroke="${INK}" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/>
  </svg>
`;

export function getFoodArtForCategory(kategori, nama = "") {
  const lower = String(nama || "").toLowerCase();
  if (lower.includes("bakso") || lower.includes("soto") || lower.includes("mie")) {
    return FOOD_ART.bowl;
  }
  if (
    lower.includes("teh") ||
    lower.includes("kopi") ||
    lower.includes("es ") ||
    lower.includes("jus") ||
    lower.includes("jamu") ||
    lower.includes("wedang") ||
    lower.includes("american") ||
    lower.includes("matcha")
  ) {
    return FOOD_ART.drink;
  }
  if (
    lower.includes("kue") ||
    lower.includes("roti") ||
    lower.includes("martabak") ||
    lower.includes("croissant") ||
    lower.includes("risol") ||
    lower.includes("tempe") ||
    lower.includes("tahu") ||
    lower.includes("kerupuk")
  ) {
    return FOOD_ART.snack;
  }
  if (kategori === "kopi_minuman") return FOOD_ART.drink;
  if (kategori === "jajanan_kue") return FOOD_ART.snack;
  return FOOD_ART.main;
}
