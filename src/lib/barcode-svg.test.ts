import { describe, expect, it } from "vitest";
import { renderCode128Svg } from "./barcode-svg";

describe("renderCode128Svg", () => {
  it("generates valid SVG markup for printable SKU/barcodes", () => {
    const svg = renderCode128Svg("KL-30-001", { height: 40 });
    expect(svg).toContain("<svg ");
    expect(svg).toContain('viewBox="0 0 ');
    expect(svg).toContain("<rect ");
    expect(svg).toContain("</svg>");
  });

  it("returns empty string for empty input", () => {
    expect(renderCode128Svg("   ")).toBe("");
  });
});
