import { describe, expect, it } from "vitest";
import { normalizeBranchStock } from "./branch-stock";

describe("normalizeBranchStock", () => {
  const branches = ["Asosiy ombor", "Filial 1", "Filial 2"];

  it("assigns full unallocated quantity to the primary branch", () => {
    expect(normalizeBranchStock({ quantity: 25, branchStock: {} }, branches)).toEqual({
      "Asosiy ombor": 25,
    });
  });

  it("allocates newly added quantity on top of existing branch balances to primary branch", () => {
    expect(
      normalizeBranchStock(
        { quantity: 20, branchStock: { "Filial 1": 6, "Filial 2": 4 } },
        branches,
      ),
    ).toEqual({
      "Asosiy ombor": 10,
      "Filial 1": 6,
      "Filial 2": 4,
    });
  });

  it("deducts excess cleanly when total quantity dropped after sales", () => {
    expect(
      normalizeBranchStock(
        { quantity: 7, branchStock: { "Asosiy ombor": 5, "Filial 1": 6 } },
        branches,
      ),
    ).toEqual({
      "Filial 1": 6,
      "Asosiy ombor": 1,
    });
  });
});
