import { describe, expect, it } from "vitest";
import { findProductByScanCode } from "./use-hardware-scanner";

describe("findProductByScanCode", () => {
  const sampleProducts = [
    { id: "p1", barcode: "4870123456789", sku: "SKU-100" },
    { id: "p2", barcode: "", sku: "ABC-999" },
    { id: "p3", barcode: "ABC-999", sku: "SKU-300" },
  ];

  it("matches barcode case-insensitively and trims whitespace", () => {
    const found = findProductByScanCode(sampleProducts, "  4870123456789 \r\n");
    expect(found?.id).toBe("p1");
  });

  it("prioritizes exact barcode match over matching SKU on another item", () => {
    const found = findProductByScanCode(sampleProducts, "abc-999");
    expect(found?.id).toBe("p3");
  });

  it("falls back to SKU match when barcode does not match", () => {
    const found = findProductByScanCode(sampleProducts, "sku-100");
    expect(found?.id).toBe("p1");
  });

  it("returns null for empty or unknown codes", () => {
    expect(findProductByScanCode(sampleProducts, "   ")).toBeNull();
    expect(findProductByScanCode(sampleProducts, "999999")).toBeNull();
  });
});
