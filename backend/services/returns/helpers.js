import { clearCached, isSupabaseConfigured, readLocalDb, supabaseClient } from "../../lib/db.js";
import { DEFAULT_STORE_BRANCHES, getLocalStoreConstants, storeCacheKey } from "../../lib/tenant.js";
import { escapeTgHtml, notifyStoreAlert } from "../../lib/telegram.js";

export function isReturnsTableMissing(err) {
  if (!err) return false;
  return (
    err.code === "42P01" ||
    err.code === "PGRST205" ||
    String(err.message || "").includes("sale_returns")
  );
}

export function isBranchStockColMissing(err) {
  if (!err) return false;
  return (
    err.code === "42703" ||
    err.code === "PGRST204" ||
    String(err.message || "").includes("branch_stock")
  );
}

export function toFeReturn(row) {
  if (!row) return null;
  return {
    id: row.id,
    storeId: row.store_id ?? row.storeId ?? "store_default",
    saleId: row.sale_id ?? row.saleId,
    customerId: row.customer_id ?? row.customerId ?? null,
    customerName: row.customer_name ?? row.customerName ?? "",
    branch: row.branch || "Asosiy ombor",
    date: row.date,
    items: Array.isArray(row.items) ? row.items : [],
    totalRefund: Number(row.total_refund ?? row.totalRefund ?? 0),
    profitReduction: Number(row.profit_reduction ?? row.profitReduction ?? 0),
    debtReduction: Number(row.debt_reduction ?? row.debtReduction ?? 0),
    paymentMethod: row.payment_method ?? row.paymentMethod ?? "Naqd",
    reason: row.reason ?? "",
    createdById: row.created_by_id ?? row.createdById ?? "",
    createdByName: row.created_by_name ?? row.createdByName ?? "",
    createdAt: row.created_at ?? row.createdAt ?? new Date().toISOString(),
  };
}

export async function clearReturnCaches(storeId) {
  await Promise.all([
    clearCached(storeCacheKey(storeId, "returns")),
    clearCached(storeCacheKey(storeId, "sales")),
    clearCached(storeCacheKey(storeId, "products")),
    clearCached(storeCacheKey(storeId, "customers")),
  ]);
}

export async function getStoreBranches(storeId) {
  if (isSupabaseConfigured) {
    const { data, error } = await supabaseClient
      .from("branches")
      .select("name")
      .eq("store_id", storeId);
    if (!error && Array.isArray(data) && data.length > 0) {
      return data.map((b) => b.name);
    }
    return [...DEFAULT_STORE_BRANCHES];
  }
  const db = readLocalDb();
  return getLocalStoreConstants(db, "branches", storeId, DEFAULT_STORE_BRANCHES);
}

export function aggregateItems(items) {
  const byProd = new Map();
  for (const item of items) {
    const prev = byProd.get(item.productId) || 0;
    byProd.set(item.productId, prev + (Number(item.qty) || 0));
  }
  return Array.from(byProd.entries()).map(([productId, qty]) => ({ productId, qty }));
}

export function computeReturnCalculations(sale, priorReturns, reqItems, productMap, customer) {
  const returnedQtyByProd = new Map();
  for (const ret of priorReturns) {
    for (const it of ret.items || []) {
      returnedQtyByProd.set(
        it.productId,
        (returnedQtyByProd.get(it.productId) || 0) + (Number(it.qty) || 0),
      );
    }
  }

  const soldByProd = new Map();
  let grossItemsTotal = 0;
  for (const sItem of sale.items || []) {
    const q = Number(sItem.qty) || 0;
    const p = Number(sItem.price) || 0;
    grossItemsTotal += q * p;
    const prev = soldByProd.get(sItem.productId);
    if (prev) {
      prev.qty += q;
    } else {
      soldByProd.set(sItem.productId, {
        productId: sItem.productId,
        productName: sItem.productName || "",
        qty: q,
        price: p,
        buyPrice: Number(sItem.buyPrice) || 0,
      });
    }
  }

  const discountRatio =
    grossItemsTotal > 0 ? Math.max(0, 1 - (Number(sale.discount) || 0) / grossItemsTotal) : 1;

  const finalItems = [];
  let rawRefundSum = 0;
  let rawProfitRedSum = 0;

  for (const reqItem of reqItems) {
    const sold = soldByProd.get(reqItem.productId);
    if (!sold) {
      return {
        status: 400,
        error: `Ushbu tovar (${reqItem.productId}) tanlangan sotuvda mavjud emas`,
      };
    }
    const already = returnedQtyByProd.get(reqItem.productId) || 0;
    const remaining = Math.max(0, sold.qty - already);
    if (reqItem.qty > remaining) {
      const pname =
        productMap.get(reqItem.productId)?.name || sold.productName || reqItem.productId;
      return {
        status: 400,
        error: `"${pname}" uchun maksimal qaytarish miqdori: ${remaining} dona`,
      };
    }

    const unitRefund = Math.round(sold.price * discountRatio);
    const lineRefund = Math.round(sold.price * discountRatio * reqItem.qty);
    const lineProfitRed = Math.round((sold.price * discountRatio - sold.buyPrice) * reqItem.qty);
    const prodName = productMap.get(reqItem.productId)?.name || sold.productName || "Tovar";

    rawRefundSum += lineRefund;
    rawProfitRedSum += lineProfitRed;
    finalItems.push({
      productId: reqItem.productId,
      productName: prodName,
      qty: reqItem.qty,
      unitPrice: unitRefund,
      buyPrice: sold.buyPrice,
      refundAmount: lineRefund,
    });
  }

  const currentSaleTotal = Math.max(0, Number(sale.total) || 0);
  const totalRefund = Math.min(currentSaleTotal, Math.round(rawRefundSum));
  const newSaleTotal = Math.max(0, currentSaleTotal - totalRefund);
  const profitReduction =
    newSaleTotal === 0 ? Number(sale.profit) || 0 : Math.round(rawProfitRedSum);
  const newSaleProfit = Number(sale.profit || 0) - profitReduction;
  const oldSalePaid = Number(sale.paid) || 0;
  const newSalePaid = Math.min(oldSalePaid, newSaleTotal);

  const currentSaleDebt =
    sale.paymentType === "Qarz" ? Math.max(0, currentSaleTotal - oldSalePaid) : 0;
  const customerDebt = customer ? Math.max(0, Number(customer.debt) || 0) : 0;
  const debtReduction =
    customer && sale.paymentType === "Qarz"
      ? Math.min(totalRefund, currentSaleDebt, customerDebt)
      : 0;

  return {
    ok: true,
    finalItems,
    totalRefund,
    newSaleTotal,
    profitReduction,
    newSaleProfit,
    newSalePaid,
    customerDebt,
    debtReduction,
  };
}

export function sendReturnAlert(storeId, userName, saleId, targetBranch, totalRefund, reason) {
  void notifyStoreAlert(
    storeId,
    "return",
    [
      `↩️ <b>Tovar qaytarildi (Vozvrat)</b>`,
      `👤 Qabul qildi: <b>${escapeTgHtml(userName || "Xodim")}</b>`,
      `🧾 Sotuv: <code>${escapeTgHtml(saleId)}</code> · Filial: <b>${escapeTgHtml(targetBranch)}</b>`,
      `💰 Summa: <b>${new Intl.NumberFormat("uz-UZ").format(totalRefund)} so'm</b>`,
      reason.trim() ? `📝 Sabab: ${escapeTgHtml(reason.trim())}` : "",
    ]
      .filter(Boolean)
      .join("\n"),
  );
}
