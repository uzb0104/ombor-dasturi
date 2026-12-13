import type { Product } from "./types";

/**
 * Tovar qoldig'ini filiallar kesimida normallashtirish.
 * Agar tovarda branchStock hali bo'sh bo'lsa, jami qoldiq asosiy omborga (branches[0]) biriktiriladi.
 */
export function normalizeBranchStock(
  product: Pick<Product, "quantity" | "branchStock">,
  branches: readonly string[],
): Record<string, number> {
  const primaryBranch = branches[0] || "Asosiy ombor";
  const totalQty = Math.max(0, Number(product?.quantity) || 0);
  const raw = product?.branchStock || {};

  const result: Record<string, number> = {};
  for (const [branch, val] of Object.entries(raw)) {
    const n = Math.max(0, Number(val) || 0);
    if (n > 0) result[branch] = n;
  }

  const sum = Object.values(result).reduce((acc, v) => acc + v, 0);
  if (totalQty > sum) {
    result[primaryBranch] = (result[primaryBranch] || 0) + (totalQty - sum);
  } else if (sum > totalQty) {
    let excess = sum - totalQty;
    const order = [primaryBranch, ...Object.keys(result).filter((k) => k !== primaryBranch)];
    for (const key of order) {
      if (excess <= 0) break;
      const cur = result[key] || 0;
      const deduct = Math.min(cur, excess);
      const next = cur - deduct;
      if (next > 0) result[key] = next;
      else delete result[key];
      excess -= deduct;
    }
  }

  return result;
}

/**
 * Faol filial tanlanganda (yoki xodim bitta filialga biriktirilganda)
 * o'sha filialdagi qoldiqni, aks holda jami ombor qoldig'ini qaytaradi.
 */
export function getProductBranchQty(
  product: Pick<Product, "quantity" | "branchStock">,
  activeBranch: string | null | undefined,
  branches: readonly string[],
): number {
  if (!activeBranch || activeBranch === "all") {
    return Math.max(0, Number(product?.quantity) || 0);
  }
  const map = normalizeBranchStock(product, branches);
  return Math.max(0, Number(map[activeBranch]) || 0);
}
