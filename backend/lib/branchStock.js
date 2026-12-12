/**
 * Filial kesimidagi qoldiqlarni normallashtirish va ko'chirish uchun umumiy helperlar.
 * Mavjud tovarlarda branchStock bo'sh bo'lsa, butun quantity asosiy omborga (branches[0]) biriktiriladi.
 */

export function normalizeBranchStock(product, branches = []) {
  const primaryBranch = branches[0] || "Asosiy ombor";
  const totalQty = Math.max(0, Number(product?.quantity) || 0);
  const raw = product?.branchStock ?? product?.branch_stock ?? {};

  const result = {};
  if (raw && typeof raw === "object" && !Array.isArray(raw)) {
    for (const [branch, val] of Object.entries(raw)) {
      const n = Math.max(0, Number(val) || 0);
      if (n > 0) result[branch] = n;
    }
  }

  let sum = Object.values(result).reduce((acc, v) => acc + v, 0);

  if (totalQty > sum) {
    result[primaryBranch] = (result[primaryBranch] || 0) + (totalQty - sum);
  } else if (sum > totalQty) {
    // Agar sotuvlar tufayli umumiy quantity kamaygan bo'lsa, avval asosiy ombordan, keyin qolganlardan moslaymiz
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

export function applyBranchStockMove(product, branches, fromBranch, toBranch, qty) {
  const moveQty = Number(qty) || 0;
  if (moveQty <= 0) {
    return { ok: false, error: "Ko'chirish miqdori musbat bo'lishi kerak" };
  }
  if (!fromBranch || !toBranch || fromBranch === toBranch) {
    return { ok: false, error: "Chiqish va qabul qiluvchi omborlar har xil bo'lishi kerak" };
  }

  const nextStock = normalizeBranchStock(product, branches);
  const available = nextStock[fromBranch] || 0;

  if (available < moveQty) {
    return {
      ok: false,
      error: `"${product.name}" uchun "${fromBranch}" omborida yetarli qoldiq yo'q (mavjud: ${available})`,
    };
  }

  const remaining = available - moveQty;
  if (remaining > 0) nextStock[fromBranch] = remaining;
  else delete nextStock[fromBranch];

  nextStock[toBranch] = (nextStock[toBranch] || 0) + moveQty;

  return { ok: true, branchStock: nextStock };
}

export function toFeTransfer(row) {
  if (!row) return null;
  return {
    id: row.id,
    storeId: row.store_id ?? row.storeId ?? "store_default",
    date: row.date,
    fromBranch: row.from_branch ?? row.fromBranch,
    toBranch: row.to_branch ?? row.toBranch,
    status: row.status || "Tasdiqlangan",
    items: Array.isArray(row.items) ? row.items : [],
    note: row.note ?? "",
    createdById: row.created_by_id ?? row.createdById ?? "",
    createdByName: row.created_by_name ?? row.createdByName ?? "",
    confirmedByName: row.confirmed_by_name ?? row.confirmedByName ?? "",
    confirmedAt: row.confirmed_at ?? row.confirmedAt ?? null,
    createdAt: row.created_at ?? row.createdAt ?? new Date().toISOString(),
  };
}
