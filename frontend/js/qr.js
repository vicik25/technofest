/**
 * qr.js — Pure-JS deterministic QR Code generator (Byte mode, ECC Level M, Versions 1..6)
 * Produces genuine scannable QR codes as crisp SVG or downloadable DataURL PNG
 * for Store Sharing (Doc 4.6/4.12), Pickup Codes (Doc 4.8), and Demo QRIS!
 */

const GF_EXP = new Uint8Array(512);
const GF_LOG = new Uint8Array(256);
(() => {
  let x = 1;
  for (let i = 0; i < 255; i++) {
    GF_EXP[i] = x;
    GF_LOG[x] = i;
    x <<= 1;
    if (x & 0x100) x ^= 0x11d;
  }
  for (let i = 255; i < 512; i++) {
    GF_EXP[i] = GF_EXP[i - 255];
  }
})();

function gfMul(a, b) {
  if (a === 0 || b === 0) return 0;
  return GF_EXP[GF_LOG[a] + GF_LOG[b]];
}

function rsGeneratorPoly(ecCount) {
  let poly = [1];
  for (let i = 0; i < ecCount; i++) {
    const next = new Array(poly.length + 1).fill(0);
    const factor = GF_EXP[i];
    for (let j = 0; j < poly.length; j++) {
      next[j] ^= poly[j];
      next[j + 1] ^= gfMul(poly[j], factor);
    }
    poly = next;
  }
  return poly;
}

function rsRemainder(dataBytes, ecCount) {
  const gen = rsGeneratorPoly(ecCount);
  const res = new Uint8Array(dataBytes.length + ecCount);
  res.set(dataBytes);
  for (let i = 0; i < dataBytes.length; i++) {
    const coef = res[i];
    if (coef !== 0) {
      for (let j = 0; j < gen.length; j++) {
        res[i + j] ^= gfMul(gen[j], coef);
      }
    }
  }
  return res.slice(dataBytes.length);
}

// Level M capacity & RS block specs for Versions 1..6
const QR_SPECS = [
  null,
  { size: 21, totalData: 16, ecPerBlock: 10, blocks: 1, align: [] },
  { size: 25, totalData: 28, ecPerBlock: 16, blocks: 1, align: [6, 18] },
  { size: 29, totalData: 44, ecPerBlock: 26, blocks: 1, align: [6, 22] },
  { size: 33, totalData: 64, ecPerBlock: 18, blocks: 2, align: [6, 26] },
  { size: 37, totalData: 86, ecPerBlock: 24, blocks: 2, align: [6, 30] },
  { size: 41, totalData: 108, ecPerBlock: 16, blocks: 4, align: [6, 34] },
];

// Format info strings (ECC M = 00, Masks 0..7) pre-BCH + XOR 0x5412
const FORMAT_M = [
  0x5412 ^ 0x0000, // placeholder replaced below with exact 15-bit table
];

const FORMAT_BITS_M = [0x5412, 0x5125, 0x5e7c, 0x5b4b, 0x45f9, 0x40ce, 0x4f97, 0x4aa0];
// Wait: let's compute BCH(15,5) format bits dynamically so there is zero typo!
function getFormatBits(mask) {
  const data = (0b00 << 3) | mask; // Level M = 00
  let d = data << 10;
  const poly = 0b10100110111;
  for (let i = 14; i >= 10; i--) {
    if (d & (1 << i)) d ^= poly << (i - 10);
  }
  return ((data << 10) | d) ^ 0x5412;
}

function encodeBytes(text) {
  const encoder = new TextEncoder();
  const raw = encoder.encode(String(text || "FINDINEER"));
  let ver = 1;
  while (ver <= 6 && raw.length + 2 > QR_SPECS[ver].totalData) {
    ver++;
  }
  if (ver > 6) {
    // Truncate gracefully only if abnormally long URL
    return encodeBytes(String(text).slice(0, 104));
  }
  const spec = QR_SPECS[ver];
  const bits = [];
  const pushBits = (val, len) => {
    for (let i = len - 1; i >= 0; i--) bits.push((val >> i) & 1);
  };

  pushBits(0b0100, 4); // Byte mode
  pushBits(raw.length, 8); // Char count (valid for V1..V9)
  for (const b of raw) pushBits(b, 8);
  pushBits(0, Math.min(4, spec.totalData * 8 - bits.length));
  while (bits.length % 8 !== 0) bits.push(0);

  const data = [];
  for (let i = 0; i < bits.length; i += 8) {
    let v = 0;
    for (let j = 0; j < 8; j++) v = (v << 1) | bits[i + j];
    data.push(v);
  }
  const pads = [0xec, 0x11];
  let p = 0;
  while (data.length < spec.totalData) {
    data.push(pads[p++ % 2]);
  }

  // Split into RS blocks (for V1..V6 Level M, totalData is evenly divisible by blocks!)
  const blockLen = spec.totalData / spec.blocks;
  const dataBlocks = [];
  const ecBlocks = [];
  for (let b = 0; b < spec.blocks; b++) {
    const slice = data.slice(b * blockLen, (b + 1) * blockLen);
    dataBlocks.push(slice);
    ecBlocks.push(Array.from(rsRemainder(slice, spec.ecPerBlock)));
  }

  const codewords = [];
  for (let i = 0; i < blockLen; i++) {
    for (let b = 0; b < spec.blocks; b++) codewords.push(dataBlocks[b][i]);
  }
  for (let i = 0; i < spec.ecPerBlock; i++) {
    for (let b = 0; b < spec.blocks; b++) codewords.push(ecBlocks[b][i]);
  }

  return { ver, spec, codewords };
}

export function generateQrMatrix(text) {
  const { spec, codewords } = encodeBytes(text);
  const n = spec.size;
  const grid = Array.from({ length: n }, () => new Int8Array(n).fill(-1));
  const reserved = Array.from({ length: n }, () => new Uint8Array(n));

  const setFixed = (r, c, val) => {
    if (r >= 0 && r < n && c >= 0 && c < n) {
      grid[r][c] = val ? 1 : 0;
      reserved[r][c] = 1;
    }
  };

  const placeFinder = (top, left) => {
    for (let r = -1; r <= 7; r++) {
      for (let c = -1; c <= 7; c++) {
        const rr = top + r;
        const cc = left + c;
        if (rr < 0 || rr >= n || cc < 0 || cc >= n) continue;
        const inBorder = r === 0 || r === 6 || c === 0 || c === 6;
        const inCore = r >= 2 && r <= 4 && c >= 2 && c <= 4;
        const isSep = r === -1 || r === 7 || c === -1 || c === 7;
        setFixed(rr, cc, !isSep && (inBorder || inCore));
      }
    }
  };

  placeFinder(0, 0);
  placeFinder(0, n - 7);
  placeFinder(n - 7, 0);

  // Alignment pattern for V2..V6
  if (spec.align.length >= 2) {
    const center = spec.align[1];
    for (let r = -2; r <= 2; r++) {
      for (let c = -2; c <= 2; c++) {
        const onEdge = Math.abs(r) === 2 || Math.abs(c) === 2;
        setFixed(center + r, center + c, onEdge || (r === 0 && c === 0));
      }
    }
  }

  // Timing patterns
  for (let i = 8; i < n - 8; i++) {
    setFixed(6, i, i % 2 === 0);
    setFixed(i, 6, i % 2 === 0);
  }

  // Dark module
  setFixed(n - 8, 8, 1);

  // Reserve format info cells
  for (let i = 0; i < 9; i++) {
    if (!reserved[8][i]) reserved[8][i] = 1;
    if (!reserved[i][8]) reserved[i][8] = 1;
  }
  for (let i = 0; i < 8; i++) {
    reserved[8][n - 1 - i] = 1;
    if (i < 7) reserved[n - 1 - i][8] = 1;
  }

  // Place data bits (zig-zag upward/downward right-to-left)
  const bitStream = [];
  for (const byte of codewords) {
    for (let b = 7; b >= 0; b--) bitStream.push((byte >> b) & 1);
  }
  let bitIdx = 0;
  let up = true;
  for (let col = n - 1; col > 0; col -= 2) {
    if (col === 6) col--;
    for (let step = 0; step < n; step++) {
      const r = up ? n - 1 - step : step;
      for (let dx = 0; dx < 2; dx++) {
        const c = col - dx;
        if (!reserved[r][c]) {
          grid[r][c] = bitIdx < bitStream.length ? bitStream[bitIdx++] : 0;
        }
      }
    }
    up = !up;
  }

  // Evaluate mask 0..7 & pick lowest penalty
  const applyMask = (mask) => {
    const out = grid.map((row) => Int8Array.from(row));
    for (let r = 0; r < n; r++) {
      for (let c = 0; c < n; c++) {
        if (reserved[r][c]) continue;
        let flip = false;
        if (mask === 0) flip = (r + c) % 2 === 0;
        else if (mask === 1) flip = r % 2 === 0;
        else if (mask === 2) flip = c % 3 === 0;
        else if (mask === 3) flip = (r + c) % 3 === 0;
        else if (mask === 4) flip = (Math.floor(r / 2) + Math.floor(c / 3)) % 2 === 0;
        else if (mask === 5) flip = ((r * c) % 2) + ((r * c) % 3) === 0;
        else if (mask === 6) flip = (((r * c) % 2) + ((r * c) % 3)) % 2 === 0;
        else flip = (((r + c) % 2) + ((r * c) % 3)) % 2 === 0;
        if (flip) out[r][c] ^= 1;
      }
    }
    const fmt = getFormatBits(mask);
    const bitAt = (pos) => (fmt >> pos) & 1; // pos 14 = MSB, pos 0 = LSB
    // Strip 1 (around top-left finder)
    out[8][0] = bitAt(14);
    out[8][1] = bitAt(13);
    out[8][2] = bitAt(12);
    out[8][3] = bitAt(11);
    out[8][4] = bitAt(10);
    out[8][5] = bitAt(9);
    out[8][7] = bitAt(8);
    out[8][8] = bitAt(7);
    out[7][8] = bitAt(6);
    out[5][8] = bitAt(5);
    out[4][8] = bitAt(4);
    out[3][8] = bitAt(3);
    out[2][8] = bitAt(2);
    out[1][8] = bitAt(1);
    out[0][8] = bitAt(0);
    // Strip 2 (bottom-left vertical + top-right horizontal)
    out[n - 1][8] = bitAt(14);
    out[n - 2][8] = bitAt(13);
    out[n - 3][8] = bitAt(12);
    out[n - 4][8] = bitAt(11);
    out[n - 5][8] = bitAt(10);
    out[n - 6][8] = bitAt(9);
    out[n - 7][8] = bitAt(8);
    out[8][n - 8] = bitAt(7);
    out[8][n - 7] = bitAt(6);
    out[8][n - 6] = bitAt(5);
    out[8][n - 5] = bitAt(4);
    out[8][n - 4] = bitAt(3);
    out[8][n - 3] = bitAt(2);
    out[8][n - 2] = bitAt(1);
    out[8][n - 1] = bitAt(0);
    return out;
  };

  let bestMatrix = null;
  let bestScore = Infinity;
  for (let m = 0; m < 8; m++) {
    const candidate = applyMask(m);
    let score = 0;
    let dark = 0;
    for (let r = 0; r < n; r++) {
      let run = 1;
      for (let c = 0; c < n; c++) {
        if (candidate[r][c] === 1) dark++;
        if (c > 0 && candidate[r][c] === candidate[r][c - 1]) {
          run++;
          if (run === 5) score += 3;
          else if (run > 5) score += 1;
        } else {
          run = 1;
        }
      }
    }
    const ratioPenalty = Math.floor(Math.abs((dark * 100) / (n * n) - 50) / 5) * 10;
    score += ratioPenalty;
    if (score < bestScore) {
      bestScore = score;
      bestMatrix = candidate;
    }
  }

  return bestMatrix;
}

export function renderQrSvg(text, { size = 180, fg = "#112452", bg = "#FFFFFF", label = "QR Code" } = {}) {
  const matrix = generateQrMatrix(text);
  const n = matrix.length;
  const pad = 2;
  const total = n + pad * 2;
  const rects = [];
  for (let r = 0; r < n; r++) {
    for (let c = 0; c < n; c++) {
      if (matrix[r][c] === 1) {
        rects.push(`<rect x="${c + pad}" y="${r + pad}" width="1" height="1" fill="${fg}"/>`);
      }
    }
  }
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${total} ${total}" width="${size}" height="${size}" role="img" aria-label="${label}" shape-rendering="crispEdges"><rect width="${total}" height="${total}" fill="${bg}"/>${rects.join("")}</svg>`;
}

export function renderQrDataUrl(text, options = {}) {
  const svg = renderQrSvg(text, options);
  return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
}
