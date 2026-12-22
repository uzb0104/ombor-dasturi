import { describe, expect, it } from "vitest";
import { buildQrDataUrl, buildQrSvg, encodeQrMatrix } from "./qr-svg";

describe("QR code generator", () => {
  it("generates a valid Version 1 (21x21) matrix with finder and timing patterns", () => {
    const matrix = encodeQrMatrix("AvtoStock");
    expect(matrix.length).toBe(21);
    expect(matrix[0].length).toBe(21);

    // Top-left finder center (3,3) is dark, separator at (0,7) is light
    expect(matrix[3][3]).toBe(true);
    expect(matrix[0][0]).toBe(true);
    expect(matrix[0][6]).toBe(true);
    expect(matrix[0][7]).toBe(false);

    // Top-right finder & bottom-left finder centers
    expect(matrix[3][17]).toBe(true);
    expect(matrix[17][3]).toBe(true);

    // Dark module always at (size - 8, 8)
    expect(matrix[21 - 8][8]).toBe(true);

    // Timing pattern alternating on row 6 (col 8..12)
    expect(matrix[6][8]).toBe(true);
    expect(matrix[6][9]).toBe(false);
    expect(matrix[6][10]).toBe(true);
  });

  it("scales up for longer UTF-8 text and emits valid SVG + data URL", () => {
    const longText =
      "Chek #20260042 | AvtoStock Jizzax | Jami: 580,000 so'm | https://t.me/avtostock";
    const matrix = encodeQrMatrix(longText);
    expect(matrix.length).toBeGreaterThanOrEqual(29);

    const svg = buildQrSvg(longText, 120);
    expect(svg).toContain("<svg");
    expect(svg).toContain('width="120"');
    expect(svg).toContain("<path d=");

    const url = buildQrDataUrl(longText, 120);
    expect(url.startsWith("data:image/svg+xml;utf8,")).toBe(true);
  });
});
