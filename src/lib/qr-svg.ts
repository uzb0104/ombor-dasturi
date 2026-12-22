// Pure TypeScript ISO/IEC 18004 QR Code encoder (Error Correction Level M, Versions 1..10).
// Synchronous, zero external dependencies — renders SVG string, raw boolean matrix (for jsPDF),
// and data URI for thermal receipt HTML & previews.

type EccMParams = {
  version: number;
  size: number;
  totalCodewords: number;
  ecCodewordsPerBlock: number;
  g1Blocks: number;
  g1Data: number;
  g2Blocks: number;
  g2Data: number;
  byteCapacity: number;
  alignCoords: number[];
};

const ECC_M_TABLE: readonly EccMParams[] = [
  {
    version: 1,
    size: 21,
    totalCodewords: 26,
    ecCodewordsPerBlock: 10,
    g1Blocks: 1,
    g1Data: 16,
    g2Blocks: 0,
    g2Data: 0,
    byteCapacity: 14,
    alignCoords: [],
  },
  {
    version: 2,
    size: 25,
    totalCodewords: 44,
    ecCodewordsPerBlock: 16,
    g1Blocks: 1,
    g1Data: 28,
    g2Blocks: 0,
    g2Data: 0,
    byteCapacity: 26,
    alignCoords: [6, 18],
  },
  {
    version: 3,
    size: 29,
    totalCodewords: 70,
    ecCodewordsPerBlock: 26,
    g1Blocks: 1,
    g1Data: 44,
    g2Blocks: 0,
    g2Data: 0,
    byteCapacity: 42,
    alignCoords: [6, 22],
  },
  {
    version: 4,
    size: 33,
    totalCodewords: 100,
    ecCodewordsPerBlock: 18,
    g1Blocks: 2,
    g1Data: 32,
    g2Blocks: 0,
    g2Data: 0,
    byteCapacity: 62,
    alignCoords: [6, 26],
  },
  {
    version: 5,
    size: 37,
    totalCodewords: 134,
    ecCodewordsPerBlock: 24,
    g1Blocks: 2,
    g1Data: 43,
    g2Blocks: 0,
    g2Data: 0,
    byteCapacity: 84,
    alignCoords: [6, 30],
  },
  {
    version: 6,
    size: 41,
    totalCodewords: 172,
    ecCodewordsPerBlock: 16,
    g1Blocks: 4,
    g1Data: 27,
    g2Blocks: 0,
    g2Data: 0,
    byteCapacity: 106,
    alignCoords: [6, 34],
  },
  {
    version: 7,
    size: 45,
    totalCodewords: 196,
    ecCodewordsPerBlock: 18,
    g1Blocks: 4,
    g1Data: 31,
    g2Blocks: 0,
    g2Data: 0,
    byteCapacity: 122,
    alignCoords: [6, 22, 38],
  },
  {
    version: 8,
    size: 49,
    totalCodewords: 242,
    ecCodewordsPerBlock: 22,
    g1Blocks: 2,
    g1Data: 38,
    g2Blocks: 2,
    g2Data: 39,
    byteCapacity: 152,
    alignCoords: [6, 24, 42],
  },
  {
    version: 9,
    size: 53,
    totalCodewords: 292,
    ecCodewordsPerBlock: 22,
    g1Blocks: 3,
    g1Data: 36,
    g2Blocks: 2,
    g2Data: 37,
    byteCapacity: 180,
    alignCoords: [6, 26, 46],
  },
  {
    version: 10,
    size: 57,
    totalCodewords: 346,
    ecCodewordsPerBlock: 26,
    g1Blocks: 4,
    g1Data: 43,
    g2Blocks: 1,
    g2Data: 44,
    byteCapacity: 213,
    alignCoords: [6, 28, 50],
  },
];

function gfMultiply(x: number, y: number): number {
  let z = 0;
  for (let i = 7; i >= 0; i--) {
    z = (z << 1) ^ ((z >>> 7) * 0x11d);
    z ^= ((y >>> i) & 1) * x;
  }
  return z;
}

function reedSolomonComputeDivisor(degree: number): Uint8Array {
  const result = new Uint8Array(degree);
  result[degree - 1] = 1;
  let root = 1;
  for (let i = 0; i < degree; i++) {
    for (let j = 0; j < result.length; j++) {
      result[j] = gfMultiply(result[j], root);
      if (j + 1 < result.length) {
        result[j] ^= result[j + 1];
      }
    }
    root = gfMultiply(root, 0x02);
  }
  return result;
}

function reedSolomonComputeRemainder(data: Uint8Array, divisor: Uint8Array): Uint8Array {
  const result = new Uint8Array(divisor.length);
  for (const b of data) {
    const factor = b ^ result[0];
    result.copyWithin(0, 1);
    result[result.length - 1] = 0;
    for (let i = 0; i < divisor.length; i++) {
      result[i] ^= gfMultiply(divisor[i], factor);
    }
  }
  return result;
}

function appendBits(val: number, len: number, bb: number[]): void {
  for (let i = len - 1; i >= 0; i--) {
    bb.push((val >>> i) & 1);
  }
}

function maskCondition(mask: number, r: number, c: number): boolean {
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
    default:
      return (((r + c) % 2) + ((r * c) % 3)) % 2 === 0;
  }
}

function drawFormatBits(modules: boolean[][], isFunction: boolean[][], mask: number): void {
  const size = modules.length;
  const data = mask; // ECC Level M = 00 -> (0 << 3) | mask
  let rem = data;
  for (let i = 0; i < 10; i++) {
    rem = (rem << 1) ^ ((rem >>> 9) * 0x537);
  }
  const bits = ((data << 10) | rem) ^ 0x5412;

  const setFn = (r: number, c: number, dark: boolean) => {
    modules[r][c] = dark;
    isFunction[r][c] = true;
  };

  for (let i = 0; i <= 5; i++) setFn(i, 8, ((bits >>> i) & 1) !== 0);
  setFn(7, 8, ((bits >>> 6) & 1) !== 0);
  setFn(8, 8, ((bits >>> 7) & 1) !== 0);
  setFn(8, 7, ((bits >>> 8) & 1) !== 0);
  for (let i = 9; i < 15; i++) setFn(8, 14 - i, ((bits >>> i) & 1) !== 0);

  for (let i = 0; i < 8; i++) setFn(8, size - 1 - i, ((bits >>> i) & 1) !== 0);
  for (let i = 8; i < 15; i++) setFn(size - 15 + i, 8, ((bits >>> i) & 1) !== 0);
  setFn(size - 8, 8, true);
}

function drawVersionBits(modules: boolean[][], isFunction: boolean[][], version: number): void {
  if (version < 7) return;
  const size = modules.length;
  let rem = version;
  for (let i = 0; i < 12; i++) {
    rem = (rem << 1) ^ ((rem >>> 11) * 0x1f25);
  }
  const bits = (version << 12) | rem;
  for (let i = 0; i < 18; i++) {
    const dark = ((bits >>> i) & 1) !== 0;
    const a = size - 11 + (i % 3);
    const b = Math.floor(i / 3);
    modules[b][a] = dark;
    isFunction[b][a] = true;
    modules[a][b] = dark;
    isFunction[a][b] = true;
  }
}

function getPenaltyScore(modules: boolean[][]): number {
  const size = modules.length;
  let score = 0;

  // N1: 5+ same color in row/col
  const evalLine = (get: (i: number) => boolean) => {
    let runColor = false;
    let runLen = 0;
    for (let i = 0; i < size; i++) {
      const color = get(i);
      if (i === 0 || color !== runColor) {
        if (runLen >= 5) score += 3 + (runLen - 5);
        runColor = color;
        runLen = 1;
      } else {
        runLen++;
      }
    }
    if (runLen >= 5) score += 3 + (runLen - 5);
  };

  for (let r = 0; r < size; r++) evalLine((c) => modules[r][c]);
  for (let c = 0; c < size; c++) evalLine((r) => modules[r][c]);

  // N2: 2x2 blocks
  for (let r = 0; r < size - 1; r++) {
    for (let c = 0; c < size - 1; c++) {
      const v = modules[r][c];
      if (v === modules[r][c + 1] && v === modules[r + 1][c] && v === modules[r + 1][c + 1]) {
        score += 3;
      }
    }
  }

  // N3: 1:1:3:1:1 with 4 light either side
  const hasFinderLike = (bits: boolean[]) => {
    for (let i = 0; i <= bits.length - 11; i++) {
      if (
        bits[i] &&
        !bits[i + 1] &&
        bits[i + 2] &&
        bits[i + 3] &&
        bits[i + 4] &&
        !bits[i + 5] &&
        bits[i + 6]
      ) {
        const beforeLight = i >= 4 && !bits[i - 1] && !bits[i - 2] && !bits[i - 3] && !bits[i - 4];
        const afterLight =
          i + 10 < bits.length && !bits[i + 7] && !bits[i + 8] && !bits[i + 9] && !bits[i + 10];
        if (beforeLight || afterLight) score += 40;
      }
    }
  };
  for (let r = 0; r < size; r++) hasFinderLike(modules[r]);
  for (let c = 0; c < size; c++) {
    const col: boolean[] = [];
    for (let r = 0; r < size; r++) col.push(modules[r][c]);
    hasFinderLike(col);
  }

  // N4: dark ratio deviation from 50%
  let darkCount = 0;
  for (let r = 0; r < size; r++) {
    for (let c = 0; c < size; c++) {
      if (modules[r][c]) darkCount++;
    }
  }
  const pct = (darkCount * 100) / (size * size);
  const k = Math.floor(Math.abs(pct - 50) / 5);
  score += k * 10;

  return score;
}

/**
 * Encodes text (UTF-8) into a QR Code boolean matrix (`true` = dark module).
 */
export function encodeQrMatrix(text: string): boolean[][] {
  const input = text && text.trim() ? text.trim() : "AvtoStock";
  let bytes = new TextEncoder().encode(input);
  const maxBytes = ECC_M_TABLE[ECC_M_TABLE.length - 1].byteCapacity;
  if (bytes.length > maxBytes) {
    bytes = bytes.slice(0, maxBytes);
  }

  const params =
    ECC_M_TABLE.find((p) => bytes.length <= p.byteCapacity) ?? ECC_M_TABLE[ECC_M_TABLE.length - 1];

  const totalDataCodewords = params.g1Blocks * params.g1Data + params.g2Blocks * params.g2Data;
  const bb: number[] = [];
  appendBits(0b0100, 4, bb); // Byte mode
  appendBits(bytes.length, params.version >= 10 ? 16 : 8, bb);
  for (const b of bytes) {
    appendBits(b, 8, bb);
  }
  const capacityBits = totalDataCodewords * 8;
  appendBits(0, Math.min(4, capacityBits - bb.length), bb);
  appendBits(0, (8 - (bb.length % 8)) % 8, bb);
  for (let padByte = 0xec; bb.length < capacityBits; padByte ^= 0xec ^ 0x11) {
    appendBits(padByte, 8, bb);
  }

  const dataCodewords = new Uint8Array(totalDataCodewords);
  for (let i = 0; i < bb.length; i++) {
    dataCodewords[i >>> 3] |= bb[i] << (7 - (i & 7));
  }

  // Split into blocks + compute Reed-Solomon EC
  const rsDiv = reedSolomonComputeDivisor(params.ecCodewordsPerBlock);
  const blocks: Uint8Array[] = [];
  let offset = 0;
  const numBlocks = params.g1Blocks + params.g2Blocks;
  const shortLen = params.g1Data;

  for (let i = 0; i < numBlocks; i++) {
    const len = i < params.g1Blocks ? params.g1Data : params.g2Data;
    const dat = dataCodewords.slice(offset, offset + len);
    offset += len;
    const ecc = reedSolomonComputeRemainder(dat, rsDiv);
    const blk = new Uint8Array(
      (i < params.g1Blocks && params.g2Blocks > 0 ? len + 1 : len) + ecc.length,
    );
    blk.set(dat, 0);
    if (i < params.g1Blocks && params.g2Blocks > 0) {
      // Interleave placeholder removed during output
      const fullBlk = new Uint8Array(len + ecc.length);
      fullBlk.set(dat, 0);
      fullBlk.set(ecc, len);
      blocks.push(fullBlk);
    } else {
      blk.set(ecc, len);
      blocks.push(blk);
    }
  }

  const allCodewords = new Uint8Array(params.totalCodewords);
  let outIdx = 0;
  const maxDataLen = params.g2Blocks > 0 ? params.g2Data : params.g1Data;
  for (let i = 0; i < maxDataLen; i++) {
    for (let b = 0; b < blocks.length; b++) {
      const bDataLen = b < params.g1Blocks ? shortLen : params.g2Data;
      if (i < bDataLen) {
        allCodewords[outIdx++] = blocks[b][i];
      }
    }
  }
  for (let i = 0; i < params.ecCodewordsPerBlock; i++) {
    for (let b = 0; b < blocks.length; b++) {
      const bDataLen = b < params.g1Blocks ? shortLen : params.g2Data;
      allCodewords[outIdx++] = blocks[b][bDataLen + i];
    }
  }

  const size = params.size;
  const modules: boolean[][] = Array.from({ length: size }, () => Array<boolean>(size).fill(false));
  const isFunction: boolean[][] = Array.from({ length: size }, () =>
    Array<boolean>(size).fill(false),
  );

  const setFn = (r: number, c: number, dark: boolean) => {
    if (r >= 0 && r < size && c >= 0 && c < size) {
      modules[r][c] = dark;
      isFunction[r][c] = true;
    }
  };

  // Timing patterns
  for (let i = 0; i < size; i++) {
    setFn(6, i, i % 2 === 0);
    setFn(i, 6, i % 2 === 0);
  }

  // Finder patterns + separators
  const drawFinder = (r0: number, c0: number) => {
    for (let dr = -1; dr <= 7; dr++) {
      for (let dc = -1; dc <= 7; dc++) {
        const r = r0 + dr;
        const c = c0 + dc;
        if (r < 0 || r >= size || c < 0 || c >= size) continue;
        const dist = Math.max(Math.abs(dr - 3), Math.abs(dc - 3));
        setFn(r, c, dist !== 2 && dist !== 4);
      }
    }
  };
  drawFinder(0, 0);
  drawFinder(0, size - 7);
  drawFinder(size - 7, 0);

  // Alignment patterns
  const coords = params.alignCoords;
  for (let i = 0; i < coords.length; i++) {
    for (let j = 0; j < coords.length; j++) {
      if (
        (i === 0 && j === 0) ||
        (i === 0 && j === coords.length - 1) ||
        (i === coords.length - 1 && j === 0)
      ) {
        continue;
      }
      const cr = coords[i];
      const cc = coords[j];
      for (let dr = -2; dr <= 2; dr++) {
        for (let dc = -2; dc <= 2; dc++) {
          setFn(cr + dr, cc + dc, Math.max(Math.abs(dr), Math.abs(dc)) !== 1);
        }
      }
    }
  }

  drawFormatBits(modules, isFunction, 0);
  drawVersionBits(modules, isFunction, params.version);

  // Place data bits in zigzag
  let bitIdx = 0;
  const totalBits = allCodewords.length * 8;
  for (let right = size - 1; right >= 1; right -= 2) {
    if (right === 6) right = 5;
    for (let vert = 0; vert < size; vert++) {
      for (let j = 0; j < 2; j++) {
        const c = right - j;
        const upward = ((right + 1) & 2) === 0;
        const r = upward ? size - 1 - vert : vert;
        if (!isFunction[r][c] && bitIdx < totalBits) {
          modules[r][c] = ((allCodewords[bitIdx >>> 3] >>> (7 - (bitIdx & 7))) & 1) !== 0;
          bitIdx++;
        }
      }
    }
  }

  // Choose best mask (0..7)
  let bestMask = 0;
  let bestScore = Infinity;
  let bestGrid = modules;

  for (let mask = 0; mask < 8; mask++) {
    const candidate = modules.map((row, r) =>
      row.map((val, c) => (!isFunction[r][c] && maskCondition(mask, r, c) ? !val : val)),
    );
    const candFn = isFunction.map((row) => [...row]);
    drawFormatBits(candidate, candFn, mask);
    const s = getPenaltyScore(candidate);
    if (s < bestScore) {
      bestScore = s;
      bestMask = mask;
      bestGrid = candidate;
    }
  }
  void bestMask;

  return bestGrid;
}

/**
 * Generates crisp compact SVG markup for the QR code with a quiet zone border.
 */
export function buildQrSvg(text: string, sizePx: number = 112): string {
  const matrix = encodeQrMatrix(text);
  const n = matrix.length;
  const quiet = 2;
  const vb = n + quiet * 2;
  const parts: string[] = [];

  for (let r = 0; r < n; r++) {
    for (let c = 0; c < n; c++) {
      if (matrix[r][c]) {
        parts.push(`M${c + quiet},${r + quiet}h1v1h-1z`);
      }
    }
  }

  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${vb} ${vb}" width="${sizePx}" height="${sizePx}" shape-rendering="crispEdges"><rect width="${vb}" height="${vb}" fill="#ffffff"/><path d="${parts.join("")}" fill="#000000"/></svg>`;
}

/**
 * Returns an SVG data URI suitable for `<img src="..." />` in React or HTML print views.
 */
export function buildQrDataUrl(text: string, sizePx: number = 112): string {
  return `data:image/svg+xml;utf8,${encodeURIComponent(buildQrSvg(text, sizePx))}`;
}
