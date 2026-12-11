/**
 * foodArt.js — Bold-ink culinary illustrations aligned with the FINDINEER palette
 * (Warm Cream #FFF3DF, Tomato Red #D93632, Butter Yellow #F5C94D, Ink Brown #292521, Soft Sand #E8DDCC).
 */

const INK = '#292521';

export const FOOD_ART = {
  main: `
    <svg viewBox="0 0 120 100" width="96" height="80" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
      <ellipse cx="60" cy="83" rx="44" ry="8" fill="#292521" opacity="0.14"/>
      <path d="M18 54 C18 76, 36 82, 60 82 C84 82, 102 76, 102 54 Z" fill="#FFF8EC" stroke="${INK}" stroke-width="3.2" stroke-linejoin="round"/>
      <ellipse cx="60" cy="54" rx="42" ry="12" fill="#FFF3DF" stroke="${INK}" stroke-width="3.2"/>
      <path d="M32 51 C32 41, 45 36, 56 41 C65 34, 84 37, 86 50 C88 57, 74 61, 58 60 C42 61, 30 57, 32 51 Z" fill="#F5C94D" stroke="${INK}" stroke-width="3" stroke-linejoin="round"/>
      <path d="M46 46 C52 40, 66 41, 70 48 C65 53, 50 53, 46 46 Z" fill="#D93632" stroke="${INK}" stroke-width="2.4"/>
      <circle cx="38" cy="54" r="5" fill="#469D68" stroke="${INK}" stroke-width="2.2"/>
      <circle cx="80" cy="53" r="4.5" fill="#469D68" stroke="${INK}" stroke-width="2.2"/>
      <path d="M46 28 Q43 22 47 17 M60 25 Q57 19 61 14 M74 28 Q71 22 75 17" stroke="${INK}" stroke-width="2.4" stroke-linecap="round"/>
    </svg>
  `,

  bowl: `
    <svg viewBox="0 0 120 100" width="96" height="80" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
      <ellipse cx="60" cy="85" rx="40" ry="7" fill="#292521" opacity="0.14"/>
      <path d="M22 48 C22 72, 36 82, 60 82 C84 82, 98 72, 98 48 Z" fill="#D93632" stroke="${INK}" stroke-width="3.2" stroke-linejoin="round"/>
      <path d="M24 58 H96" stroke="#FFF3DF" stroke-width="3.2"/>
      <ellipse cx="60" cy="48" rx="38" ry="11" fill="#F5C94D" stroke="${INK}" stroke-width="3.2"/>
      <circle cx="48" cy="48" r="7" fill="#A85E12" stroke="${INK}" stroke-width="2.5"/>
      <circle cx="67" cy="49" r="6.5" fill="#A85E12" stroke="${INK}" stroke-width="2.5"/>
      <path d="M35 46 C42 42, 52 44, 56 47" stroke="${INK}" stroke-width="2.2" stroke-linecap="round"/>
      <path d="M74 44 L98 16 M80 46 L104 22" stroke="${INK}" stroke-width="3.2" stroke-linecap="round"/>
      <path d="M44 28 Q41 21 45 15 M58 26 Q55 19 59 13" stroke="${INK}" stroke-width="2.4" stroke-linecap="round"/>
    </svg>
  `,

  drink: `
    <svg viewBox="0 0 120 100" width="92" height="80" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
      <ellipse cx="60" cy="87" rx="28" ry="6" fill="#292521" opacity="0.14"/>
      <path d="M62 28 L72 10 L82 10" stroke="${INK}" stroke-width="3.5" stroke-linecap="round" stroke-linejoin="round"/>
      <path d="M36 32 L43 84 C43 86, 77 86, 77 84 L84 32 Z" fill="#FFF8EC" stroke="${INK}" stroke-width="3.2" stroke-linejoin="round"/>
      <path d="M39 48 L43 84 C43 86, 77 86, 77 84 L81 48 Z" fill="#A85E12" stroke="${INK}" stroke-width="2.8" stroke-linejoin="round"/>
      <rect x="47" y="42" width="11" height="11" rx="2" transform="rotate(-10 47 42)" fill="#E8DDCC" stroke="${INK}" stroke-width="2.2"/>
      <rect x="63" y="45" width="11" height="11" rx="2" transform="rotate(12 63 45)" fill="#E8DDCC" stroke="${INK}" stroke-width="2.2"/>
      <path d="M32 32 C32 25, 88 25, 88 32 Z" fill="#D93632" stroke="${INK}" stroke-width="3.2" stroke-linejoin="round"/>
      <rect x="44" y="59" width="32" height="14" rx="4" fill="#F5C94D" stroke="${INK}" stroke-width="2.2"/>
    </svg>
  `,

  snack: `
    <svg viewBox="0 0 120 100" width="96" height="80" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
      <ellipse cx="60" cy="84" rx="40" ry="7" fill="#292521" opacity="0.14"/>
      <path d="M22 66 C22 40, 44 26, 66 28 C88 30, 100 48, 96 72 C72 78, 42 78, 22 66 Z" fill="#F5C94D" stroke="${INK}" stroke-width="3.2" stroke-linejoin="round"/>
      <path d="M26 52 C34 36, 54 24, 72 28 C84 30, 92 40, 94 52 C74 44, 46 46, 26 52 Z" fill="#E8DDCC" stroke="${INK}" stroke-width="2.8" stroke-linejoin="round"/>
      <path d="M32 44 C42 30, 62 24, 78 32" stroke="#D93632" stroke-width="4" stroke-linecap="round"/>
      <circle cx="48" cy="60" r="2.2" fill="${INK}"/>
      <circle cx="62" cy="64" r="2.2" fill="${INK}"/>
      <circle cx="76" cy="59" r="2.2" fill="${INK}"/>
      <circle cx="55" cy="54" r="2.2" fill="${INK}"/>
    </svg>
  `,
};

export const HERO_STACK_LAYERS = [
  `<svg viewBox="0 0 120 34" width="112" height="32" fill="none"><path d="M14 28 C14 10, 106 10, 106 28 Z" fill="#F5C94D" stroke="${INK}" stroke-width="3.2" stroke-linejoin="round"/><circle cx="42" cy="18" r="2" fill="#FFF3DF"/><circle cx="62" cy="14" r="2" fill="#FFF3DF"/><circle cx="80" cy="19" r="2" fill="#FFF3DF"/></svg>`,
  `<svg viewBox="0 0 120 22" width="112" height="20" fill="none"><path d="M12 11 Q24 3 36 11 T60 11 T84 11 T108 11 Q96 20 84 13 T60 13 T36 13 T12 11 Z" fill="#469D68" stroke="${INK}" stroke-width="2.8" stroke-linejoin="round"/></svg>`,
  `<svg viewBox="0 0 120 20" width="112" height="19" fill="none"><path d="M14 6 H106 L96 16 L80 10 L62 18 L44 10 L24 16 Z" fill="#F5C94D" stroke="${INK}" stroke-width="2.8" stroke-linejoin="round"/></svg>`,
  `<svg viewBox="0 0 120 24" width="112" height="22" fill="none"><rect x="14" y="4" width="92" height="16" rx="8" fill="#D93632" stroke="${INK}" stroke-width="3"/><path d="M24 12 H96" stroke="#292521" stroke-width="2" stroke-dasharray="6 6"/></svg>`,
  `<svg viewBox="0 0 120 24" width="112" height="22" fill="none"><path d="M16 4 H104 L100 18 C100 21, 20 21, 20 18 Z" fill="#F5C94D" stroke="${INK}" stroke-width="3.2" stroke-linejoin="round"/></svg>`,
];

export const HERO_TAKEAWAY_BOX = `
  <svg viewBox="0 0 140 110" width="128" height="100" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
    <path d="M24 44 L44 16 H118 L98 44 Z" fill="#FFF3DF" stroke="${INK}" stroke-width="3" stroke-linejoin="round"/>
    <rect x="24" y="44" width="74" height="48" rx="4" fill="#FFF8EC" stroke="${INK}" stroke-width="3.2"/>
    <path d="M98 44 L118 32 V78 L98 92 Z" fill="#E8DDCC" stroke="${INK}" stroke-width="3.2" stroke-linejoin="round"/>
    <circle cx="61" cy="68" r="14" fill="#F5C94D" stroke="${INK}" stroke-width="2.6"/>
    <path d="M55 68 L60 73 L69 63" stroke="${INK}" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/>
  </svg>
`;

export function getFoodArtForCategory(kategori, nama = '') {
  const lower = String(nama || '').toLowerCase();
  if (lower.includes('bakso') || lower.includes('soto') || lower.includes('mie')) {
    return FOOD_ART.bowl;
  }
  if (lower.includes('teh') || lower.includes('kopi') || lower.includes('es ') || lower.includes('jus') || lower.includes('jamu') || lower.includes('wedang') || lower.includes('american') || lower.includes('matcha')) {
    return FOOD_ART.drink;
  }
  if (lower.includes('kue') || lower.includes('roti') || lower.includes('martabak') || lower.includes('croissant') || lower.includes('risol') || lower.includes('tempe') || lower.includes('tahu') || lower.includes('kerupuk')) {
    return FOOD_ART.snack;
  }
  if (kategori === 'kopi_minuman') return FOOD_ART.drink;
  if (kategori === 'jajanan_kue') return FOOD_ART.snack;
  return FOOD_ART.main;
}

/**
 * Playful 2D cartoon scenes aligned with the Red-Cream Neo-Brutalism identity.
 * Internal SVG classes (.cartoon-steam, .cartoon-wheel, .cartoon-sway, .cartoon-bob, .cartoon-scan-line)
 * are animated subtly in css/motion.css and respect prefers-reduced-motion.
 */
export const CARTOON_SCENES = {
  foodCart: `
    <svg viewBox="0 0 260 190" class="cartoon-scene-svg cartoon-bob" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
      <ellipse cx="130" cy="173" rx="94" ry="9" fill="#292521" opacity="0.22"/>
      <!-- Steam wisps -->
      <path class="cartoon-steam" d="M88 64 Q83 54 89 45 M106 60 Q101 50 107 41 M166 64 Q161 54 167 45" stroke="#FFF3DF" stroke-width="3" stroke-linecap="round"/>
      <!-- Awning Poles -->
      <rect x="46" y="48" width="8" height="62" fill="#E8DDCC" stroke="${INK}" stroke-width="3"/>
      <rect x="206" y="48" width="8" height="62" fill="#E8DDCC" stroke="${INK}" stroke-width="3"/>
      <!-- Striped Red-Cream Awning -->
      <path d="M32 48 L48 20 H212 L228 48 Z" fill="#FFF8EC" stroke="${INK}" stroke-width="3.2" stroke-linejoin="round"/>
      <path d="M72 20 L64 48 H96 L102 20 Z M130 20 L128 48 H160 L158 20 Z M186 20 L192 48 H228 L212 20 Z" fill="#D93632" stroke="${INK}" stroke-width="2.6" stroke-linejoin="round"/>
      <path d="M32 48 Q48 60 64 48 Q80 60 96 48 Q112 60 128 48 Q144 60 160 48 Q176 60 192 48 Q208 60 228 48" fill="#FFF8EC" stroke="${INK}" stroke-width="3" stroke-linejoin="round"/>
      <!-- Hanging Menu Sign -->
      <g class="cartoon-sway" style="transform-origin:194px 52px;">
        <rect x="176" y="56" width="38" height="24" rx="5" fill="#F5C94D" stroke="${INK}" stroke-width="2.6"/>
        <path d="M184 65 H206 M184 72 H200" stroke="${INK}" stroke-width="2.4" stroke-linecap="round"/>
      </g>
      <!-- Counter Items: Bowl & Drink -->
      <path d="M70 88 C70 102, 82 108, 96 108 C110 108, 122 102, 122 88 Z" fill="#D93632" stroke="${INK}" stroke-width="2.8"/>
      <ellipse cx="96" cy="88" rx="26" ry="7" fill="#F5C94D" stroke="${INK}" stroke-width="2.8"/>
      <rect x="134" y="76" width="24" height="32" rx="4" fill="#FFF8EC" stroke="${INK}" stroke-width="2.8"/>
      <path d="M148 76 L154 64 L161 64" stroke="${INK}" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"/>
      <path d="M131 77 H161" stroke="#D93632" stroke-width="4" stroke-linecap="round"/>
      <!-- Cart Body -->
      <rect x="44" y="106" width="172" height="50" rx="8" fill="#FFF8EC" stroke="${INK}" stroke-width="3.4"/>
      <rect x="54" y="114" width="152" height="22" rx="5" fill="#F5C94D" stroke="${INK}" stroke-width="2.6"/>
      <path d="M74 125 H146" stroke="${INK}" stroke-width="3" stroke-linecap="round"/>
      <circle cx="184" cy="125" r="5" fill="#D93632" stroke="${INK}" stroke-width="2.2"/>
      <!-- Handlebar -->
      <path d="M216 116 H236 L242 104" stroke="${INK}" stroke-width="3.6" stroke-linecap="round" stroke-linejoin="round"/>
      <!-- Cart Wheels -->
      <g class="cartoon-wheel" style="transform-origin:78px 160px;">
        <circle cx="78" cy="160" r="15" fill="#292521"/>
        <circle cx="78" cy="160" r="6" fill="#FFF3DF" stroke="${INK}" stroke-width="2"/>
      </g>
      <g class="cartoon-wheel" style="transform-origin:182px 160px;">
        <circle cx="182" cy="160" r="15" fill="#292521"/>
        <circle cx="182" cy="160" r="6" fill="#FFF3DF" stroke="${INK}" stroke-width="2"/>
      </g>
    </svg>
  `,

  foodcourtPlaza: `
    <svg viewBox="0 0 260 185" class="cartoon-scene-svg cartoon-bob" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
      <ellipse cx="130" cy="170" rx="100" ry="8" fill="#292521" opacity="0.22"/>
      <!-- Festive Bunting String -->
      <path d="M26 24 Q130 46 234 24" stroke="#FFF3DF" stroke-width="2.6" stroke-linecap="round"/>
      <g class="cartoon-sway" style="transform-origin:72px 32px;">
        <polygon points="58,28 72,44 82,31" fill="#F5C94D" stroke="${INK}" stroke-width="2.4"/>
        <polygon points="106,33 118,48 130,34" fill="#FFF8EC" stroke="${INK}" stroke-width="2.4"/>
        <polygon points="154,32 166,47 178,30" fill="#F5C94D" stroke="${INK}" stroke-width="2.4"/>
      </g>
      <!-- Left Kiosk -->
      <rect x="28" y="68" width="90" height="92" rx="8" fill="#FFF8EC" stroke="${INK}" stroke-width="3.2"/>
      <path d="M22 68 L34 46 H112 L124 68 Z" fill="#F5C94D" stroke="${INK}" stroke-width="3.2" stroke-linejoin="round"/>
      <rect x="40" y="78" width="66" height="40" rx="5" fill="#E8DDCC" stroke="${INK}" stroke-width="2.6"/>
      <path d="M56 106 C56 96, 90 96, 90 106 Z" fill="#D93632" stroke="${INK}" stroke-width="2.4"/>
      <!-- Right Kiosk -->
      <rect x="142" y="68" width="90" height="92" rx="8" fill="#FFF8EC" stroke="${INK}" stroke-width="3.2"/>
      <path d="M136 68 L148 46 H226 L238 68 Z" fill="#FFF8EC" stroke="${INK}" stroke-width="3.2" stroke-linejoin="round"/>
      <path d="M164 46 L160 68 H186 L188 46 Z M202 46 L204 68 H238 L226 46 Z" fill="#D93632" stroke="${INK}" stroke-width="2.2"/>
      <rect x="154" y="78" width="66" height="40" rx="5" fill="#F5C94D" stroke="${INK}" stroke-width="2.6"/>
      <rect x="176" y="84" width="22" height="28" rx="4" fill="#FFF8EC" stroke="${INK}" stroke-width="2.4"/>
      <path d="M188 84 L193 74" stroke="${INK}" stroke-width="2.4" stroke-linecap="round"/>
      <!-- Shared Center Table -->
      <rect x="96" y="132" width="68" height="10" rx="4" fill="#E8DDCC" stroke="${INK}" stroke-width="3"/>
      <path d="M108 142 V164 M152 142 V164" stroke="${INK}" stroke-width="3.2" stroke-linecap="round"/>
      <circle cx="130" cy="126" r="6" fill="#D93632" stroke="${INK}" stroke-width="2.2"/>
    </svg>
  `,

  cartBag: `
    <svg viewBox="0 0 230 185" class="cartoon-scene-svg cartoon-bob" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
      <ellipse cx="115" cy="168" rx="76" ry="8" fill="#292521" opacity="0.2"/>
      <!-- Peeking Food Items -->
      <path class="cartoon-steam" d="M74 44 Q69 34 75 26 M146 38 Q141 28 147 20" stroke="#FFF3DF" stroke-width="2.8" stroke-linecap="round"/>
      <!-- Drink cup peeking right -->
      <path d="M140 42 L150 22 L164 22" stroke="${INK}" stroke-width="3.2" stroke-linecap="round" stroke-linejoin="round"/>
      <rect x="122" y="42" width="38" height="58" rx="6" fill="#FFF8EC" stroke="${INK}" stroke-width="3"/>
      <rect x="118" y="42" width="46" height="10" rx="4" fill="#F5C94D" stroke="${INK}" stroke-width="2.8"/>
      <!-- Burger bun peeking left -->
      <path d="M58 84 C58 56, 114 56, 114 84 Z" fill="#F5C94D" stroke="${INK}" stroke-width="3" stroke-linejoin="round"/>
      <circle cx="76" cy="70" r="2" fill="#FFF8EC"/><circle cx="92" cy="66" r="2" fill="#FFF8EC"/>
      <rect x="56" y="84" width="60" height="10" rx="5" fill="#469D68" stroke="${INK}" stroke-width="2.6"/>
      <!-- Paper Takeaway Bag -->
      <path d="M52 88 H168 L178 160 C178 164, 42 164, 42 160 Z" fill="#FFF3DF" stroke="${INK}" stroke-width="3.4" stroke-linejoin="round"/>
      <path d="M52 88 L64 76 H156 L168 88" fill="#E8DDCC" stroke="${INK}" stroke-width="3" stroke-linejoin="round"/>
      <!-- Bag Handles -->
      <path d="M84 88 C84 62, 136 62, 136 88" stroke="${INK}" stroke-width="3.4" stroke-linecap="round"/>
      <!-- Brand Stamp on Bag -->
      <rect x="76" y="106" width="68" height="38" rx="8" fill="#D93632" stroke="${INK}" stroke-width="2.8"/>
      <circle cx="110" cy="125" r="11" fill="#F5C94D" stroke="${INK}" stroke-width="2.4"/>
      <path d="M105 125 L109 129 L116 121" stroke="${INK}" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"/>
      <!-- Ticket Tag -->
      <g class="cartoon-sway" style="transform-origin:170px 104px;">
        <rect x="158" y="104" width="38" height="24" rx="5" transform="rotate(-10 158 104)" fill="#F5C94D" stroke="${INK}" stroke-width="2.6"/>
        <path d="M166 114 H186" stroke="${INK}" stroke-width="2.4" stroke-linecap="round"/>
      </g>
    </svg>
  `,

  orderKitchen: `
    <svg viewBox="0 0 240 185" class="cartoon-scene-svg cartoon-bob" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
      <ellipse cx="120" cy="168" rx="82" ry="8" fill="#292521" opacity="0.22"/>
      <!-- Rising Aroma Steam -->
      <path class="cartoon-steam" d="M86 58 Q80 44 88 32 M114 52 Q108 38 116 26 M142 58 Q136 44 144 32" stroke="#FFF3DF" stroke-width="3.2" stroke-linecap="round"/>
      <!-- Pot Lid & Cloche -->
      <path d="M62 86 C62 58, 166 58, 166 86 Z" fill="#FFF8EC" stroke="${INK}" stroke-width="3.2" stroke-linejoin="round"/>
      <circle cx="114" cy="54" r="9" fill="#F5C94D" stroke="${INK}" stroke-width="3"/>
      <!-- Cooking Pot Body -->
      <path d="M44 92 H58 M170 92 H184" stroke="${INK}" stroke-width="4.2" stroke-linecap="round"/>
      <path d="M58 86 H170 V132 C170 148, 58 148, 58 132 Z" fill="#E8DDCC" stroke="${INK}" stroke-width="3.4" stroke-linejoin="round"/>
      <rect x="76" y="102" width="76" height="18" rx="5" fill="#F5C94D" stroke="${INK}" stroke-width="2.4"/>
      <path d="M88 111 H140" stroke="${INK}" stroke-width="2.6" stroke-linecap="round"/>
      <!-- Floating Queue Ticket -->
      <g class="cartoon-sway" style="transform-origin:188px 80px;">
        <path d="M168 60 H212 V118 L205 113 L197 118 L190 113 L182 118 L175 113 L168 118 Z" fill="#FFF8EC" stroke="${INK}" stroke-width="2.8" stroke-linejoin="round"/>
        <rect x="176" y="70" width="28" height="12" rx="3" fill="#D93632"/>
        <path d="M176 92 H204 M176 100 H196" stroke="${INK}" stroke-width="2.4" stroke-linecap="round"/>
      </g>
    </svg>
  `,

  profileFoodie: `
    <svg viewBox="0 0 210 170" class="cartoon-scene-svg cartoon-bob" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
      <ellipse cx="105" cy="156" rx="68" ry="7" fill="#292521" opacity="0.22"/>
      <!-- Chef Hat / Cap -->
      <path d="M62 66 C48 62, 48 40, 66 38 C72 22, 102 18, 114 34 C132 30, 146 46, 134 66 Z" fill="#FFF8EC" stroke="${INK}" stroke-width="3.2" stroke-linejoin="round"/>
      <rect x="64" y="64" width="68" height="16" rx="4" fill="#F5C94D" stroke="${INK}" stroke-width="3"/>
      <!-- Smiling Food Card / Mug -->
      <rect x="52" y="88" width="106" height="58" rx="14" fill="#FFF8EC" stroke="${INK}" stroke-width="3.2"/>
      <circle cx="84" cy="112" r="14" fill="#D93632" stroke="${INK}" stroke-width="2.6"/>
      <path d="M78 112 L83 117 L91 108" stroke="#FFF3DF" stroke-width="2.8" stroke-linecap="round" stroke-linejoin="round"/>
      <path d="M108 106 H142 M108 118 H134" stroke="${INK}" stroke-width="3" stroke-linecap="round"/>
      <circle cx="154" cy="76" r="12" fill="#F5C94D" stroke="${INK}" stroke-width="2.6"/>
      <path d="M154 70 L156 75 L161 75 L157 78 L158 83 L154 80 L150 83 L151 78 L147 75 L152 75 Z" fill="${INK}"/>
    </svg>
  `,

  merchantCounter: `
    <svg viewBox="0 0 270 195" class="cartoon-scene-svg cartoon-bob" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
      <ellipse cx="135" cy="178" rx="96" ry="9" fill="#292521" opacity="0.24"/>
      <!-- Hanging Menu & Trend Board -->
      <rect x="34" y="24" width="84" height="52" rx="8" fill="#FFF8EC" stroke="${INK}" stroke-width="3"/>
      <path d="M46 60 L62 46 L76 54 L104 34" stroke="#D93632" stroke-width="3.5" stroke-linecap="round" stroke-linejoin="round"/>
      <circle cx="104" cy="34" r="5" fill="#F5C94D" stroke="${INK}" stroke-width="2.2"/>
      <!-- Merchant Character Behind Counter -->
      <circle cx="164" cy="60" r="18" fill="#FFF3DF" stroke="${INK}" stroke-width="3"/>
      <!-- Apron & Cap -->
      <path d="M144 52 C146 38, 182 38, 184 52 Z" fill="#F5C94D" stroke="${INK}" stroke-width="2.8"/>
      <circle cx="158" cy="59" r="2.2" fill="${INK}"/><circle cx="170" cy="59" r="2.2" fill="${INK}"/>
      <path d="M159 66 Q164 71 169 66" stroke="${INK}" stroke-width="2.4" stroke-linecap="round"/>
      <path d="M138 112 C138 86, 190 86, 190 112 Z" fill="#D93632" stroke="${INK}" stroke-width="3"/>
      <!-- Countertop & POS Cash Register -->
      <rect x="52" y="92" width="54" height="22" rx="4" fill="#F5C94D" stroke="${INK}" stroke-width="2.8"/>
      <path d="M62 84 H96 V92 H62 Z" fill="#FFF8EC" stroke="${INK}" stroke-width="2.6"/>
      <rect x="196" y="94" width="32" height="20" rx="5" fill="#469D68" stroke="${INK}" stroke-width="2.6"/>
      <rect x="32" y="112" width="206" height="58" rx="10" fill="#FFF8EC" stroke="${INK}" stroke-width="3.4"/>
      <rect x="46" y="124" width="178" height="14" rx="4" fill="#E8DDCC" stroke="${INK}" stroke-width="2.4"/>
      <rect x="92" y="144" width="86" height="16" rx="5" fill="#D93632" stroke="${INK}" stroke-width="2.4"/>
    </svg>
  `,
};

export const CUSTOMER_JOURNEY_ART = {
  browse: `
    <svg viewBox="0 0 110 88" width="96" height="76" fill="none" aria-hidden="true">
      <rect x="28" y="10" width="54" height="68" rx="10" fill="#FFF8EC" stroke="${INK}" stroke-width="3"/>
      <path d="M22 26 L28 12 H82 L88 26 Z" fill="#D93632" stroke="${INK}" stroke-width="2.8" stroke-linejoin="round"/>
      <circle cx="52" cy="48" r="12" fill="#F5C94D" stroke="${INK}" stroke-width="2.6"/>
      <path d="M61 57 L71 67" stroke="${INK}" stroke-width="3.2" stroke-linecap="round"/>
    </svg>
  `,
  scan: `
    <svg viewBox="0 0 110 88" width="96" height="76" fill="none" aria-hidden="true">
      <rect x="22" y="12" width="66" height="64" rx="10" fill="#FFF8EC" stroke="${INK}" stroke-width="3"/>
      <rect x="34" y="24" width="14" height="14" rx="2" fill="#292521"/>
      <rect x="62" y="24" width="14" height="14" rx="2" fill="#292521"/>
      <rect x="34" y="50" width="14" height="14" rx="2" fill="#292521"/>
      <rect x="54" y="44" width="10" height="10" fill="#F5C94D" stroke="${INK}" stroke-width="2"/>
      <rect x="66" y="54" width="10" height="10" fill="#292521"/>
      <line class="cartoon-scan-line" x1="26" y1="44" x2="84" y2="44" stroke="#D93632" stroke-width="3" stroke-linecap="round"/>
    </svg>
  `,
  pay: `
    <svg viewBox="0 0 110 88" width="96" height="76" fill="none" aria-hidden="true">
      <rect x="18" y="24" width="74" height="48" rx="9" fill="#FFF8EC" stroke="${INK}" stroke-width="3"/>
      <rect x="18" y="34" width="74" height="12" fill="#F5C94D" stroke="${INK}" stroke-width="2.6"/>
      <circle cx="72" cy="58" r="7" fill="#469D68" stroke="${INK}" stroke-width="2.2"/>
      <path d="M69 58 L71 61 L76 55" stroke="#FFF8EC" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/>
      <path d="M28 58 H50" stroke="${INK}" stroke-width="3" stroke-linecap="round"/>
    </svg>
  `,
  pickup: HERO_TAKEAWAY_BOX,
};

export const MERCHANT_MINI_ART = {
  products: `
    <svg viewBox="0 0 88 74" width="64" height="54" fill="none" aria-hidden="true">
      <path d="M14 28 L44 14 L74 28 V56 L44 68 L14 56 Z" fill="#FFF8EC" stroke="${INK}" stroke-width="3" stroke-linejoin="round"/>
      <path d="M14 28 L44 40 L74 28 M44 40 V68" stroke="${INK}" stroke-width="2.8" stroke-linejoin="round"/>
      <circle cx="62" cy="22" r="10" fill="#F5C94D" stroke="${INK}" stroke-width="2.4"/>
      <path d="M58 22 H66 M62 18 V26" stroke="${INK}" stroke-width="2.2" stroke-linecap="round"/>
    </svg>
  `,
  pos: `
    <svg viewBox="0 0 88 74" width="64" height="54" fill="none" aria-hidden="true">
      <rect x="14" y="26" width="60" height="36" rx="7" fill="#FFF8EC" stroke="${INK}" stroke-width="3"/>
      <rect x="24" y="12" width="40" height="16" rx="4" fill="#F5C94D" stroke="${INK}" stroke-width="2.6"/>
      <rect x="24" y="36" width="22" height="14" rx="3" fill="#D93632" stroke="${INK}" stroke-width="2.2"/>
      <circle cx="58" cy="40" r="3" fill="${INK}"/><circle cx="66" cy="40" r="3" fill="${INK}"/>
      <circle cx="58" cy="49" r="3" fill="${INK}"/><circle cx="66" cy="49" r="3" fill="${INK}"/>
    </svg>
  `,
  reports: `
    <svg viewBox="0 0 88 74" width="64" height="54" fill="none" aria-hidden="true">
      <rect x="16" y="12" width="56" height="50" rx="8" fill="#FFF8EC" stroke="${INK}" stroke-width="3"/>
      <rect x="26" y="36" width="10" height="16" rx="2" fill="#F5C94D" stroke="${INK}" stroke-width="2.2"/>
      <rect x="40" y="26" width="10" height="26" rx="2" fill="#D93632" stroke="${INK}" stroke-width="2.2"/>
      <rect x="54" y="20" width="10" height="32" rx="2" fill="#469D68" stroke="${INK}" stroke-width="2.2"/>
    </svg>
  `,
  simulation: `
    <svg viewBox="0 0 88 74" width="64" height="54" fill="none" aria-hidden="true">
      <rect x="16" y="10" width="46" height="54" rx="8" fill="#FFF8EC" stroke="${INK}" stroke-width="3"/>
      <rect x="24" y="18" width="30" height="12" rx="3" fill="#E8DDCC" stroke="${INK}" stroke-width="2.2"/>
      <circle cx="29" cy="40" r="4" fill="#D93632"/><circle cx="40" cy="40" r="4" fill="#F5C94D"/><circle cx="51" cy="40" r="4" fill="${INK}"/>
      <circle cx="29" cy="52" r="4" fill="${INK}"/><rect x="37" y="48" width="17" height="8" rx="3" fill="#469D68"/>
      <circle cx="66" cy="52" r="11" fill="#F5C94D" stroke="${INK}" stroke-width="2.6"/>
    </svg>
  `,
  settings: `
    <svg viewBox="0 0 88 74" width="64" height="54" fill="none" aria-hidden="true">
      <rect x="16" y="26" width="56" height="36" rx="7" fill="#FFF8EC" stroke="${INK}" stroke-width="3"/>
      <path d="M12 26 L20 12 H68 L76 26 Z" fill="#D93632" stroke="${INK}" stroke-width="2.8" stroke-linejoin="round"/>
      <circle cx="44" cy="44" r="10" fill="#F5C94D" stroke="${INK}" stroke-width="2.6"/>
      <circle cx="44" cy="44" r="3.5" fill="${INK}"/>
    </svg>
  `,
};

export function getOrderStatusCartoonArt(status) {
  if (status === 'ready') return HERO_TAKEAWAY_BOX;
  if (status === 'preparing') return FOOD_ART.bowl;
  if (status === 'completed') return FOOD_ART.snack;
  if (status === 'rejected' || status === 'cancelled') return FOOD_ART.drink;
  return FOOD_ART.main;
}

export const SECTION_ART = {
  trophyStars: `
    <svg viewBox="0 0 112 96" class="cartoon-mini-svg cartoon-wiggle" fill="none" aria-hidden="true">
      <ellipse cx="56" cy="85" rx="30" ry="5" fill="#292521" opacity="0.16"/>
      <path class="cartoon-sparkle" d="M22 24 L25 30 L31 31 L26 35 L27 41 L22 38 L17 41 L18 35 L13 31 L19 30 Z" fill="#F5C94D" stroke="${INK}" stroke-width="2"/>
      <path class="cartoon-sparkle" style="animation-delay:-0.9s;" d="M90 18 L92 23 L97 24 L93 27 L94 32 L90 29 L86 32 L87 27 L83 24 L88 23 Z" fill="#D93632" stroke="${INK}" stroke-width="2"/>
      <path d="M32 28 H80 V44 C80 60, 68 68, 56 68 C44 68, 32 60, 32 44 Z" fill="#F5C94D" stroke="${INK}" stroke-width="3.2" stroke-linejoin="round"/>
      <path d="M32 34 H22 C20 46, 26 52, 34 50 M80 34 H90 C92 46, 86 52, 78 50" stroke="${INK}" stroke-width="3" stroke-linecap="round"/>
      <rect x="49" y="68" width="14" height="10" fill="#FFF8EC" stroke="${INK}" stroke-width="2.8"/>
      <rect x="38" y="77" width="36" height="8" rx="4" fill="#D93632" stroke="${INK}" stroke-width="2.8"/>
      <path d="M56 37 L58.5 43 L65 43.8 L60 48.2 L61.2 54.6 L56 51.4 L50.8 54.6 L52 48.2 L47 43.8 L53.5 43 Z" fill="#FFF8EC" stroke="${INK}" stroke-width="2"/>
    </svg>
  `,

  culinaryCombo: `
    <svg viewBox="0 0 210 130" class="cartoon-scene-svg cartoon-bob" fill="none" aria-hidden="true">
      <ellipse cx="105" cy="116" rx="84" ry="8" fill="#292521" opacity="0.16"/>
      <path class="cartoon-steam" d="M74 36 Q70 26 76 18 M152 34 Q148 24 154 16" stroke="#292521" opacity="0.45" stroke-width="2.6" stroke-linecap="round"/>
      <!-- Drink Back Right -->
      <path d="M148 36 L158 18 L170 18" stroke="${INK}" stroke-width="3" stroke-linecap="round"/>
      <path d="M130 40 L135 100 H168 L173 40 Z" fill="#FFF8EC" stroke="${INK}" stroke-width="3" stroke-linejoin="round"/>
      <path d="M126 40 H177" stroke="#D93632" stroke-width="5.5" stroke-linecap="round"/>
      <rect x="140" y="60" width="22" height="16" rx="4" fill="#F5C94D" stroke="${INK}" stroke-width="2.2"/>
      <!-- Bakso Bowl Left -->
      <path d="M28 74 C28 100, 44 108, 70 108 C96 108, 112 100, 112 74 Z" fill="#D93632" stroke="${INK}" stroke-width="3.2" stroke-linejoin="round"/>
      <ellipse cx="70" cy="74" rx="42" ry="11" fill="#F5C94D" stroke="${INK}" stroke-width="3"/>
      <circle cx="58" cy="74" r="7" fill="#A85E12" stroke="${INK}" stroke-width="2.4"/>
      <circle cx="76" cy="73" r="7" fill="#A85E12" stroke="${INK}" stroke-width="2.4"/>
      <!-- Front Burger -->
      <path d="M84 82 C84 62, 138 62, 138 82 Z" fill="#F5C94D" stroke="${INK}" stroke-width="3" stroke-linejoin="round"/>
      <rect x="82" y="82" width="58" height="9" rx="4" fill="#469D68" stroke="${INK}" stroke-width="2.6"/>
      <rect x="84" y="91" width="54" height="10" rx="4" fill="#D93632" stroke="${INK}" stroke-width="2.6"/>
      <path d="M84 101 H138 V108 C138 111, 84 111, 84 108 Z" fill="#FFF8EC" stroke="${INK}" stroke-width="2.8"/>
    </svg>
  `,

  simulationTarget: `
    <svg viewBox="0 0 120 92" class="cartoon-mini-svg cartoon-wiggle" fill="none" aria-hidden="true">
      <rect x="14" y="16" width="46" height="60" rx="8" fill="#FFF8EC" stroke="${INK}" stroke-width="3"/>
      <rect x="22" y="24" width="30" height="12" rx="3" fill="#E8DDCC" stroke="${INK}" stroke-width="2.2"/>
      <circle cx="28" cy="46" r="4" fill="#D93632"/><circle cx="38" cy="46" r="4" fill="#F5C94D"/><circle cx="48" cy="46" r="4" fill="${INK}"/>
      <rect x="24" y="56" width="28" height="10" rx="3" fill="#469D68" stroke="${INK}" stroke-width="2"/>
      <!-- Bullseye & Coin -->
      <circle cx="86" cy="46" r="24" fill="#FFF8EC" stroke="${INK}" stroke-width="3"/>
      <circle cx="86" cy="46" r="15" fill="#D93632" stroke="${INK}" stroke-width="2.4"/>
      <circle cx="86" cy="46" r="7" fill="#F5C94D" stroke="${INK}" stroke-width="2.2"/>
      <path d="M104 24 L88 44" stroke="${INK}" stroke-width="3.2" stroke-linecap="round"/>
      <circle cx="105" cy="23" r="4" fill="#F5C94D" stroke="${INK}" stroke-width="2"/>
    </svg>
  `,

  storeWelcome: `
    <svg viewBox="0 0 96 80" width="54" height="45" fill="none" aria-hidden="true">
      <rect x="14" y="28" width="68" height="42" rx="7" fill="#FFF8EC" stroke="${INK}" stroke-width="3"/>
      <path d="M10 28 L18 12 H78 L86 28 Z" fill="#D93632" stroke="${INK}" stroke-width="3" stroke-linejoin="round"/>
      <rect x="26" y="40" width="24" height="18" rx="4" fill="#F5C94D" stroke="${INK}" stroke-width="2.4"/>
      <rect x="56" y="40" width="16" height="30" rx="3" fill="#E8DDCC" stroke="${INK}" stroke-width="2.4"/>
    </svg>
  `,
};

export const KPI_MINI_ART = {
  omzet: `
    <svg viewBox="0 0 40 36" width="34" height="30" fill="none" aria-hidden="true">
      <circle cx="16" cy="20" r="10" fill="#F5C94D" stroke="${INK}" stroke-width="2.4"/>
      <circle cx="25" cy="14" r="9" fill="#FFF8EC" stroke="${INK}" stroke-width="2.4"/>
      <path d="M22 14 H28 M25 11 V17" stroke="${INK}" stroke-width="2.2" stroke-linecap="round"/>
    </svg>
  `,
  trx: `
    <svg viewBox="0 0 40 36" width="34" height="30" fill="none" aria-hidden="true">
      <path d="M9 5 H31 V31 L27 28 L23 31 L19 28 L15 31 L9 28 Z" fill="#FFF8EC" stroke="${INK}" stroke-width="2.4" stroke-linejoin="round"/>
      <path d="M15 13 H25 M15 19 H22" stroke="#D93632" stroke-width="2.4" stroke-linecap="round"/>
    </svg>
  `,
  profit: `
    <svg viewBox="0 0 40 36" width="34" height="30" fill="none" aria-hidden="true">
      <rect x="6" y="6" width="28" height="24" rx="5" fill="#E8DDCC" stroke="${INK}" stroke-width="2.4"/>
      <path d="M11 23 L17 17 L22 20 L29 12" stroke="#469D68" stroke-width="2.8" stroke-linecap="round" stroke-linejoin="round"/>
      <circle cx="29" cy="12" r="2.8" fill="#F5C94D" stroke="${INK}" stroke-width="1.8"/>
    </svg>
  `,
  orders: `
    <svg viewBox="0 0 40 36" width="34" height="30" fill="none" aria-hidden="true">
      <path d="M10 24 C10 13, 30 13, 30 24 Z" fill="#D93632" stroke="${INK}" stroke-width="2.4"/>
      <circle cx="20" cy="11" r="3" fill="#F5C94D" stroke="${INK}" stroke-width="2"/>
      <rect x="7" y="24" width="26" height="5" rx="2.5" fill="#FFF8EC" stroke="${INK}" stroke-width="2.2"/>
    </svg>
  `,
};

export const ADMIN_ART = {
  verify: `
    <svg viewBox="0 0 44 40" width="36" height="32" fill="none" aria-hidden="true">
      <path d="M22 4 L7 10 V19 C7 28, 13.5 34, 22 36 C30.5 34, 37 28, 37 19 V10 Z" fill="#D93632" stroke="${INK}" stroke-width="2.6" stroke-linejoin="round"/>
      <path d="M16 20 L20 24 L29 15" stroke="#FFF8EC" stroke-width="2.8" stroke-linecap="round" stroke-linejoin="round"/>
    </svg>
  `,
  stores: `
    <svg viewBox="0 0 44 40" width="36" height="32" fill="none" aria-hidden="true">
      <rect x="8" y="16" width="28" height="18" rx="4" fill="#FFF8EC" stroke="${INK}" stroke-width="2.6"/>
      <path d="M6 16 L10 7 H34 L38 16 Z" fill="#F5C94D" stroke="${INK}" stroke-width="2.6" stroke-linejoin="round"/>
      <rect x="18" y="23" width="8" height="11" fill="#D93632" stroke="${INK}" stroke-width="2"/>
    </svg>
  `,
  reviews: `
    <svg viewBox="0 0 44 40" width="36" height="32" fill="none" aria-hidden="true">
      <path d="M7 8 H37 V27 H19 L11 34 V27 H7 Z" fill="#FFF8EC" stroke="${INK}" stroke-width="2.6" stroke-linejoin="round"/>
      <path d="M22 12 L24 16 L28 16.5 L25 19.5 L25.8 23.5 L22 21.5 L18.2 23.5 L19 19.5 L16 16.5 L20 16 Z" fill="#F5C94D" stroke="${INK}" stroke-width="1.8"/>
    </svg>
  `,
  venue: `
    <svg viewBox="0 0 44 40" width="36" height="32" fill="none" aria-hidden="true">
      <path d="M22 35 C22 35, 10 24, 10 15 A12 12 0 1 1 34 15 C34 24, 22 35, 22 35 Z" fill="#F5C94D" stroke="${INK}" stroke-width="2.6"/>
      <circle cx="22" cy="15" r="5" fill="#D93632" stroke="${INK}" stroke-width="2.2"/>
    </svg>
  `,
};

export const POS_ART = {
  emptyTicket: `
    <svg viewBox="0 0 96 76" width="76" height="60" fill="none" aria-hidden="true">
      <path d="M22 10 H74 V64 L66 59 L58 64 L50 59 L42 64 L34 59 L22 64 Z" fill="#FFF8EC" stroke="${INK}" stroke-width="2.8" stroke-linejoin="round"/>
      <rect x="32" y="20" width="32" height="10" rx="3" fill="#F5C94D" stroke="${INK}" stroke-width="2.2"/>
      <path d="M32 38 H64 M32 46 H54" stroke="${INK}" stroke-width="2.4" stroke-linecap="round"/>
    </svg>
  `,
};
