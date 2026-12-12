// Standard ISO/IEC 15417 Code 128 bar/space width patterns (indices 0..106)
const CODE128_PATTERNS: readonly string[] = [
  "212222",
  "222122",
  "222221",
  "121223",
  "121322",
  "131222",
  "122213",
  "122312",
  "132212",
  "221213",
  "221312",
  "231212",
  "112232",
  "122132",
  "122231",
  "113222",
  "123122",
  "123221",
  "223211",
  "221132",
  "221231",
  "213212",
  "223112",
  "312131",
  "311222",
  "321122",
  "321221",
  "312212",
  "322112",
  "322211",
  "212123",
  "212321",
  "232121",
  "111323",
  "131123",
  "131321",
  "112313",
  "132113",
  "132311",
  "211313",
  "231113",
  "231311",
  "112133",
  "112331",
  "132131",
  "113123",
  "113321",
  "133121",
  "313121",
  "211331",
  "231131",
  "213113",
  "213311",
  "213131",
  "311123",
  "311321",
  "331121",
  "312113",
  "312311",
  "332111",
  "314111",
  "221411",
  "431111",
  "111224",
  "111422",
  "121124",
  "121421",
  "141122",
  "141221",
  "112214",
  "112412",
  "122114",
  "122411",
  "142112",
  "142211",
  "241211",
  "221114",
  "413111",
  "241112",
  "134111",
  "111242",
  "121142",
  "121241",
  "114212",
  "124112",
  "124211",
  "411212",
  "421112",
  "421211",
  "212141",
  "214121",
  "412121",
  "111143",
  "111341",
  "131141",
  "114113",
  "114311",
  "411113",
  "411311",
  "113141",
  "114131",
  "311141",
  "411131",
  "211412",
  "211214",
  "211232",
  "2331112",
];

function escapeXml(str: string): string {
  return str
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

/**
 * Encodes a string into Code 128B modules and returns an inline SVG string
 * scannable by standard 1D barcode scanners.
 */
export function renderCode128Svg(
  rawText: string,
  options: { height?: number; barWidth?: number; showText?: boolean } = {},
): string {
  const height = options.height ?? 34;
  const barWidth = options.barWidth ?? 1.5;
  const showText = options.showText ?? true;

  // Sanitize to printable ASCII (32..126) for Code 128B
  const text = String(rawText || "")
    .replace(/[^\x20-\x7e]/g, "")
    .trim()
    .slice(0, 32);

  if (!text) return "";

  const startCode = 104; // Code B
  const stopCode = 106;
  const codes: number[] = [startCode];
  let checksum = startCode;

  for (let i = 0; i < text.length; i += 1) {
    const val = text.charCodeAt(i) - 32;
    codes.push(val);
    checksum += val * (i + 1);
  }
  codes.push(checksum % 103);
  codes.push(stopCode);

  const rects: string[] = [];
  let cursor = 10; // quiet zone left (10 modules)

  for (const code of codes) {
    const pattern = CODE128_PATTERNS[code];
    if (!pattern) continue;
    for (let j = 0; j < pattern.length; j += 1) {
      const w = Number(pattern[j]);
      if (j % 2 === 0) {
        rects.push(
          `<rect x="${cursor * barWidth}" y="0" width="${w * barWidth}" height="${height}" />`,
        );
      }
      cursor += w;
    }
  }

  const totalWidth = Math.ceil((cursor + 10) * barWidth);
  const textHeight = showText ? 12 : 0;
  const svgHeight = height + textHeight;

  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${totalWidth} ${svgHeight}" width="100%" height="${svgHeight}" style="display:block;max-width:100%;">
    <g fill="#000">${rects.join("")}</g>
    ${
      showText
        ? `<text x="${totalWidth / 2}" y="${height + 10}" text-anchor="middle" font-family="monospace" font-size="10" fill="#111">${escapeXml(text)}</text>`
        : ""
    }
  </svg>`;
}
