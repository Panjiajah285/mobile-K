/**
 * Pure TypeScript QR Code Matrix Generator (Byte mode, ECC Level L, Versions 1..10).
 * Zero native dependencies — works identically on iOS, Android, Expo Go, and Web.
 */

export interface QrMatrix {
  size: number;
  modules: boolean[][];
}

// Capacity in bytes for Byte mode, ECC Level L (versions 1..10)
const VERSION_SPECS: {
  version: number;
  totalCodewords: number;
  ecCodewordsPerBlock: number;
  numBlocks: number;
  alignmentCenters: number[];
}[] = [
  { version: 1, totalCodewords: 26, ecCodewordsPerBlock: 7, numBlocks: 1, alignmentCenters: [] },
  { version: 2, totalCodewords: 44, ecCodewordsPerBlock: 10, numBlocks: 1, alignmentCenters: [6, 18] },
  { version: 3, totalCodewords: 70, ecCodewordsPerBlock: 15, numBlocks: 1, alignmentCenters: [6, 22] },
  { version: 4, totalCodewords: 100, ecCodewordsPerBlock: 20, numBlocks: 1, alignmentCenters: [6, 26] },
  { version: 5, totalCodewords: 134, ecCodewordsPerBlock: 26, numBlocks: 1, alignmentCenters: [6, 30] },
  { version: 6, totalCodewords: 172, ecCodewordsPerBlock: 18, numBlocks: 2, alignmentCenters: [6, 34] },
  { version: 7, totalCodewords: 196, ecCodewordsPerBlock: 20, numBlocks: 2, alignmentCenters: [6, 22, 38] },
  { version: 8, totalCodewords: 242, ecCodewordsPerBlock: 24, numBlocks: 2, alignmentCenters: [6, 24, 42] },
  { version: 9, totalCodewords: 292, ecCodewordsPerBlock: 30, numBlocks: 2, alignmentCenters: [6, 26, 46] },
  { version: 10, totalCodewords: 346, ecCodewordsPerBlock: 18, numBlocks: 4, alignmentCenters: [6, 28, 50] },
];

// ECC Level L format bits (mask 0..7) precomputed with BCH(15,5) + mask 0x5412
const FORMAT_BITS_L = [
  0x77c4, 0x72f3, 0x7daa, 0x789d, 0x662f, 0x6318, 0x6c41, 0x6976,
];

// Version information bits for versions 7..10 (Golay BCH(18,6))
const VERSION_INFO_BITS: Record<number, number> = {
  7: 0x07c94,
  8: 0x085bc,
  9: 0x09a99,
  10: 0x0a4d3,
};

// GF(256) exp/log tables with primitive polynomial 0x11D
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

function gfMul(a: number, b: number): number {
  if (a === 0 || b === 0) return 0;
  return GF_EXP[GF_LOG[a] + GF_LOG[b]];
}

function rsGeneratorPoly(degree: number): Uint8Array {
  let poly = new Uint8Array([1]);
  for (let i = 0; i < degree; i++) {
    const next = new Uint8Array(poly.length + 1);
    const factor = GF_EXP[i];
    for (let j = 0; j < poly.length; j++) {
      next[j] ^= poly[j];
      next[j + 1] ^= gfMul(poly[j], factor);
    }
    poly = next;
  }
  return poly;
}

function rsComputeEc(data: Uint8Array, ecLen: number): Uint8Array {
  const gen = rsGeneratorPoly(ecLen);
  const res = new Uint8Array(ecLen);
  for (let i = 0; i < data.length; i++) {
    const factor = data[i] ^ res[0];
    res.copyWithin(0, 1);
    res[ecLen - 1] = 0;
    if (factor !== 0) {
      for (let j = 0; j < ecLen; j++) {
        res[j] ^= gfMul(gen[j + 1], factor);
      }
    }
  }
  return res;
}

function utf8Bytes(str: string): number[] {
  const out: number[] = [];
  for (let i = 0; i < str.length; i++) {
    let c = str.charCodeAt(i);
    if (c < 0x80) {
      out.push(c);
    } else if (c < 0x800) {
      out.push(0xc0 | (c >> 6), 0x80 | (c & 0x3f));
    } else if (c >= 0xd800 && c < 0xdc00 && i + 1 < str.length) {
      const c2 = str.charCodeAt(++i);
      const code = 0x10000 + (((c & 0x3ff) << 10) | (c2 & 0x3ff));
      out.push(
        0xf0 | (code >> 18),
        0x80 | ((code >> 12) & 0x3f),
        0x80 | ((code >> 6) & 0x3f),
        0x80 | (code & 0x3f)
      );
    } else {
      out.push(0xe0 | (c >> 12), 0x80 | ((c >> 6) & 0x3f), 0x80 | (c & 0x3f));
    }
  }
  return out;
}

function appendBits(bits: number[], value: number, count: number) {
  for (let i = count - 1; i >= 0; i--) {
    bits.push((value >>> i) & 1);
  }
}

function selectSpec(byteLen: number) {
  for (const spec of VERSION_SPECS) {
    const dataCodewords = spec.totalCodewords - spec.ecCodewordsPerBlock * spec.numBlocks;
    const lenBits = spec.version <= 9 ? 8 : 16;
    const maxBytes = Math.floor((dataCodewords * 8 - 4 - lenBits) / 8);
    if (byteLen <= maxBytes) {
      return spec;
    }
  }
  return VERSION_SPECS[VERSION_SPECS.length - 1];
}

function encodeDataCodewords(bytes: number[], spec: (typeof VERSION_SPECS)[number]): Uint8Array {
  const dataCodewords = spec.totalCodewords - spec.ecCodewordsPerBlock * spec.numBlocks;
  const lenBits = spec.version <= 9 ? 8 : 16;
  const maxBytes = Math.floor((dataCodewords * 8 - 4 - lenBits) / 8);
  const clipped = bytes.slice(0, maxBytes);

  const bits: number[] = [];
  // Byte mode indicator: 0100
  appendBits(bits, 0b0100, 4);
  appendBits(bits, clipped.length, lenBits);
  for (const b of clipped) {
    appendBits(bits, b, 8);
  }

  const maxBits = dataCodewords * 8;
  // Terminator (up to 4 zero bits)
  const term = Math.min(4, maxBits - bits.length);
  appendBits(bits, 0, term);

  // Align to byte boundary
  while (bits.length % 8 !== 0) {
    bits.push(0);
  }

  // Pad bytes 0xEC, 0x11 alternating
  const padBytes = [0xec, 0x11];
  let padIdx = 0;
  while (bits.length < maxBits) {
    appendBits(bits, padBytes[padIdx % 2], 8);
    padIdx++;
  }

  const out = new Uint8Array(dataCodewords);
  for (let i = 0; i < dataCodewords; i++) {
    let val = 0;
    for (let j = 0; j < 8; j++) {
      val = (val << 1) | bits[i * 8 + j];
    }
    out[i] = val;
  }
  return out;
}

function interleaveBlocks(data: Uint8Array, spec: (typeof VERSION_SPECS)[number]): Uint8Array {
  const { numBlocks, ecCodewordsPerBlock } = spec;
  const totalData = data.length;
  const shortLen = Math.floor(totalData / numBlocks);
  const longCount = totalData % numBlocks;
  const shortCount = numBlocks - longCount;

  const dataBlocks: Uint8Array[] = [];
  const ecBlocks: Uint8Array[] = [];
  let offset = 0;

  for (let i = 0; i < numBlocks; i++) {
    const blockLen = shortLen + (i >= shortCount ? 1 : 0);
    const block = data.slice(offset, offset + blockLen);
    offset += blockLen;
    dataBlocks.push(block);
    ecBlocks.push(rsComputeEc(block, ecCodewordsPerBlock));
  }

  const result: number[] = [];
  const maxDataLen = shortLen + (longCount > 0 ? 1 : 0);
  for (let i = 0; i < maxDataLen; i++) {
    for (let b = 0; b < numBlocks; b++) {
      if (i < dataBlocks[b].length) result.push(dataBlocks[b][i]);
    }
  }
  for (let i = 0; i < ecCodewordsPerBlock; i++) {
    for (let b = 0; b < numBlocks; b++) {
      result.push(ecBlocks[b][i]);
    }
  }

  return new Uint8Array(result);
}

function drawFinderPattern(modules: boolean[][], isFunc: boolean[][], row: number, col: number) {
  const size = modules.length;
  for (let r = -1; r <= 7; r++) {
    for (let c = -1; c <= 7; c++) {
      const rr = row + r;
      const cc = col + c;
      if (rr < 0 || rr >= size || cc < 0 || cc >= size) continue;
      const inOuter = r >= 0 && r <= 6 && c >= 0 && c <= 6;
      const onBorder = inOuter && (r === 0 || r === 6 || c === 0 || c === 6);
      const inCenter = r >= 2 && r <= 4 && c >= 2 && c <= 4;
      modules[rr][cc] = onBorder || inCenter;
      isFunc[rr][cc] = true;
    }
  }
}

function drawAlignmentPattern(modules: boolean[][], isFunc: boolean[][], centerR: number, centerC: number) {
  for (let r = -2; r <= 2; r++) {
    for (let c = -2; c <= 2; c++) {
      const rr = centerR + r;
      const cc = centerC + c;
      const dist = Math.max(Math.abs(r), Math.abs(c));
      modules[rr][cc] = dist !== 1;
      isFunc[rr][cc] = true;
    }
  }
}

function drawFormatBits(modules: boolean[][], isFunc: boolean[][], mask: number) {
  const size = modules.length;
  const bits = FORMAT_BITS_L[mask];

  // Top-left horizontal & vertical
  for (let i = 0; i <= 5; i++) {
    const bit = ((bits >>> i) & 1) === 1;
    modules[8][i] = bit;
    isFunc[8][i] = true;
  }
  modules[8][7] = ((bits >>> 6) & 1) === 1;
  isFunc[8][7] = true;
  modules[8][8] = ((bits >>> 7) & 1) === 1;
  isFunc[8][8] = true;
  modules[7][8] = ((bits >>> 8) & 1) === 1;
  isFunc[7][8] = true;
  for (let i = 9; i < 15; i++) {
    modules[14 - i][8] = ((bits >>> i) & 1) === 1;
    isFunc[14 - i][8] = true;
  }

  // Bottom-left vertical & top-right horizontal
  for (let i = 0; i < 8; i++) {
    modules[size - 1 - i][8] = ((bits >>> i) & 1) === 1;
    isFunc[size - 1 - i][8] = true;
  }
  // Dark module
  modules[size - 8][8] = true;
  isFunc[size - 8][8] = true;
  for (let i = 8; i < 15; i++) {
    modules[8][size - 15 + i] = ((bits >>> i) & 1) === 1;
    isFunc[8][size - 15 + i] = true;
  }
}

function drawVersionBits(modules: boolean[][], isFunc: boolean[][], version: number) {
  const info = VERSION_INFO_BITS[version];
  if (!info) return;
  const size = modules.length;
  for (let i = 0; i < 18; i++) {
    const bit = ((info >>> i) & 1) === 1;
    const a = size - 11 + (i % 3);
    const b = Math.floor(i / 3);
    modules[a][b] = bit;
    isFunc[a][b] = true;
    modules[b][a] = bit;
    isFunc[b][a] = true;
  }
}

function shouldMask(mask: number, r: number, c: number): boolean {
  switch (mask) {
    case 0:
      return (r + c) % 2 === 0;
    case 1:
      return r % 2 === 0;
    case 2:
      return c % 3 === 0;
    case 3:
      return (r + c) % 3 === 0;
    case 4:
      return (Math.floor(r / 2) + Math.floor(c / 3)) % 2 === 0;
    case 5:
      return ((r * c) % 2) + ((r * c) % 3) === 0;
    case 6:
      return (((r * c) % 2) + ((r * c) % 3)) % 2 === 0;
    case 7:
    default:
      return (((r + c) % 2) + ((r * c) % 3)) % 2 === 0;
  }
}

function penaltyScore(modules: boolean[][]): number {
  const size = modules.length;
  let score = 0;

  // Rule 1: Runs in rows & cols
  for (let r = 0; r < size; r++) {
    let run = 1;
    for (let c = 1; c < size; c++) {
      if (modules[r][c] === modules[r][c - 1]) {
        run++;
      } else {
        if (run >= 5) score += 3 + (run - 5);
        run = 1;
      }
    }
    if (run >= 5) score += 3 + (run - 5);
  }
  for (let c = 0; c < size; c++) {
    let run = 1;
    for (let r = 1; r < size; r++) {
      if (modules[r][c] === modules[r - 1][c]) {
        run++;
      } else {
        if (run >= 5) score += 3 + (run - 5);
        run = 1;
      }
    }
    if (run >= 5) score += 3 + (run - 5);
  }

  // Rule 2: 2x2 blocks
  for (let r = 0; r < size - 1; r++) {
    for (let c = 0; c < size - 1; c++) {
      const v = modules[r][c];
      if (v === modules[r][c + 1] && v === modules[r + 1][c] && v === modules[r + 1][c + 1]) {
        score += 3;
      }
    }
  }

  return score;
}

export function generateQrMatrix(text: string): QrMatrix {
  const bytes = utf8Bytes(text);
  const spec = selectSpec(bytes.length);
  const size = 17 + spec.version * 4;

  const data = encodeDataCodewords(bytes, spec);
  const allCodewords = interleaveBlocks(data, spec);

  // Convert codewords to bit stream
  const bitStream: boolean[] = [];
  for (let i = 0; i < allCodewords.length; i++) {
    for (let b = 7; b >= 0; b--) {
      bitStream.push(((allCodewords[i] >>> b) & 1) === 1);
    }
  }

  // Build base matrix with function patterns
  const baseModules: boolean[][] = Array.from({ length: size }, () => Array(size).fill(false));
  const isFunc: boolean[][] = Array.from({ length: size }, () => Array(size).fill(false));

  // Finder patterns
  drawFinderPattern(baseModules, isFunc, 0, 0);
  drawFinderPattern(baseModules, isFunc, 0, size - 7);
  drawFinderPattern(baseModules, isFunc, size - 7, 0);

  // Timing patterns
  for (let i = 8; i < size - 8; i++) {
    const dark = i % 2 === 0;
    if (!isFunc[6][i]) {
      baseModules[6][i] = dark;
      isFunc[6][i] = true;
    }
    if (!isFunc[i][6]) {
      baseModules[i][6] = dark;
      isFunc[i][6] = true;
    }
  }

  // Alignment patterns (skip corners overlapping finder patterns)
  const centers = spec.alignmentCenters;
  for (let i = 0; i < centers.length; i++) {
    for (let j = 0; j < centers.length; j++) {
      const isCorner =
        (i === 0 && j === 0) ||
        (i === 0 && j === centers.length - 1) ||
        (i === centers.length - 1 && j === 0);
      if (!isCorner) {
        drawAlignmentPattern(baseModules, isFunc, centers[i], centers[j]);
      }
    }
  }

  // Reserve format & version info modules
  drawFormatBits(baseModules, isFunc, 0);
  if (spec.version >= 7) {
    drawVersionBits(baseModules, isFunc, spec.version);
  }

  // Place data bits in zigzag order
  let bitIdx = 0;
  let upward = true;
  for (let right = size - 1; right >= 1; right -= 2) {
    if (right === 6) right = 5; // skip vertical timing column
    for (let step = 0; step < size; step++) {
      const r = upward ? size - 1 - step : step;
      for (let dc = 0; dc < 2; dc++) {
        const c = right - dc;
        if (!isFunc[r][c]) {
          baseModules[r][c] = bitIdx < bitStream.length ? bitStream[bitIdx++] : false;
        }
      }
    }
    upward = !upward;
  }

  // Pick best mask pattern
  let bestMask = 0;
  let bestScore = Infinity;
  let bestModules = baseModules;

  for (let mask = 0; mask < 8; mask++) {
    const candidate = baseModules.map((row) => row.slice());
    for (let r = 0; r < size; r++) {
      for (let c = 0; c < size; c++) {
        if (!isFunc[r][c] && shouldMask(mask, r, c)) {
          candidate[r][c] = !candidate[r][c];
        }
      }
    }
    drawFormatBits(candidate, isFunc, mask);
    if (spec.version >= 7) {
      drawVersionBits(candidate, isFunc, spec.version);
    }
    const s = penaltyScore(candidate);
    if (s < bestScore) {
      bestScore = s;
      bestMask = mask;
      bestModules = candidate;
    }
  }

  // Re-apply bestMask info already written above
  void bestMask;

  return { size, modules: bestModules };
}
