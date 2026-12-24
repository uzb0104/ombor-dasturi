import { isSupabaseConfigured, supabaseClient, clearCached, readLocalDb } from "../lib/db.js";
import {
  belongsToStore,
  DEFAULT_STORE_ID,
  isHeadStorePrivileged,
  storeCacheKey,
} from "../lib/tenant.js";
import { applyBranchStockDelta, safeSupabaseInsertWithBranch } from "../lib/branchDb.js";
import { formatSomPlain, notifyStoreOperation } from "../lib/storeActivity.js";
import { escapeTgHtml, getRawTelegramConfig, notifyStoreAlert } from "../lib/telegram.js";

/** Mask cost/profit fields when user lacks head-store cost visibility. */
export function applySalesCostVisibility(sales, canSeeCost) {
  if (canSeeCost) return sales;
  return (sales || []).map((sale) => ({
    ...sale,
    profit: 0,
    items: (sale.items || []).map((it) => ({ ...it, buyPrice: 0 })),
  }));
}

async function loadStoreProductsCostMap(storeId, items) {
  const ids = [...new Set((items || []).map((i) => i.productId).filter(Boolean))];
  const map = new Map();
  if (ids.length === 0) return map;

  if (isSupabaseConfigured) {
    try {
      const { data } = await supabaseClient
        .from("products")
        .select("id, name, buy_price")
        .eq("store_id", storeId)
        .in("id", ids);
      for (const row of data || []) {
        map.set(row.id, { name: row.name, buyPrice: Number(row.buy_price || 0) });
      }
    } catch {
      // keep empty map on lookup error
    }
  } else {
    const db = readLocalDb();
    for (const p of db.products || []) {
      if (belongsToStore(p, storeId) && ids.includes(p.id)) {
        map.set(p.id, { name: p.name, buyPrice: Number(p.buyPrice || p.buy_price || 0) });
      }
    }
  }
  return map;
}

/** Prevent non-head-store users from selling below cost price. */
export async function applySaleCostGuard(storeId, user, sale, items) {
  if (isHeadStorePrivileged(user)) {
    return { items, sale };
  }
  const costMap = await loadStoreProductsCostMap(storeId, items);
  let resolvedAny = false;
  const guardedItems = (items || []).map((item) => {
    const entry = costMap.get(item.productId);
    if (!entry || entry.buyPrice <= 0) return item;
    resolvedAny = true;
    return { ...item, buyPrice: entry.buyPrice };
  });

  for (const item of guardedItems) {
    const entry = costMap.get(item.productId);
    if (entry && entry.buyPrice > 0 && Number(item.price || 0) < entry.buyPrice) {
      return {
        error: `"${item.productName || entry.name || item.productId}" tovarini tan narxidan (${formatSomPlain(entry.buyPrice)}) past narxda (${formatSomPlain(item.price)}) sotish taqiqlangan!`,
      };
    }
  }

  const totalCost = guardedItems.reduce(
    (sum, it) => sum + (Number(it.qty) || 0) * (Number(it.buyPrice) || 0),
    0,
  );
  if (totalCost > 0 && Number(sale.total || 0) < totalCost) {
    return {
      error: `Chegirmadan keyingi jami summa (${formatSomPlain(sale.total)}) tan narxidan (${formatSomPlain(totalCost)}) past! Zararga sotish taqiqlangan.`,
    };
  }

  const nextSale = resolvedAny
    ? { ...sale, profit: Math.round(Number(sale.total || 0) - totalCost) }
    : sale;
  return { items: guardedItems, sale: nextSale };
}

/** Send unified sale-created notification and big-discount check. */
export function notifySaleCreated(storeId, user, sale, items, branch) {
  triggerBigDiscountAlert(storeId, user, sale, items);
  const payDesc =
    sale.paymentType === "Aralash"
      ? `Aralash: Naqd ${formatSomPlain(sale.cashPaid || 0)} + Karta ${formatSomPlain(sale.cardPaid || 0)}`
      : sale.paymentType || "Naqd";
  notifyStoreOperation(storeId, user, {
    icon: "🛒",
    title: "Yangi sotuv (Kassa)",
    branch,
    alertKind: "sale_create",
    lines: [
      `💰 Summa: <b>${formatSomPlain(sale.total)}</b> (${payDesc})`,
      `📦 Tovarlar: <b>${items.length} xil</b>`,
      sale.customerName ? `👤 Mijoz: <b>${sale.customerName}</b>` : "",
    ],
  });
}

/** Send unified sale-edited notification. */
export function notifySaleEdited(storeId, user, id, sale, branch) {
  notifyStoreOperation(storeId, user, {
    icon: "✏️",
    title: "Sotuv tahrirlandi",
    branch: branch || sale.branch || "",
    lines: [`🧾 Chek: <code>${id}</code>`, `💰 Yangi summa: <b>${formatSomPlain(sale.total)}</b>`],
  });
}

export function itemsToDeltas(items, sign = -1) {
  const deltas = {};
  for (const it of items || []) {
    const pid = it.productId || it.product_id;
    const qty = Number(it.qty) || 0;
    if (pid && qty) deltas[pid] = (deltas[pid] || 0) + sign * qty;
  }
  return deltas;
}

export async function clearSalesCaches(storeId) {
  await Promise.all([
    clearCached(storeCacheKey(storeId, "sales")),
    clearCached(storeCacheKey(storeId, "products")),
    clearCached(storeCacheKey(storeId, "customers")),
  ]);
}

export function applyLocalCustomerSaleDelta(db, storeId, sale, sign = 1) {
  if (!sale?.customerId) return;
  const debtDelta = sale.paymentType === "Qarz" ? Math.max(0, sale.total - (sale.paid || 0)) : 0;
  db.customers = (db.customers || []).map((c) => {
    if (c.id !== sale.customerId || !belongsToStore(c, storeId)) return c;
    return {
      ...c,
      debt: Math.max(0, (c.debt || 0) + sign * debtDelta),
      totalPurchases: Math.max(0, (c.totalPurchases || 0) + sign * (sale.total || 0)),
    };
  });
}

export function triggerBigDiscountAlert(storeId, user, sale, items) {
  const gross = (items || []).reduce(
    (s, it) => s + (Number(it.qty) || 0) * (Number(it.price) || 0),
    0,
  );
  const disc = Number(sale.discount) || 0;
  if (gross <= 0 || disc <= 0) return;
  const pct = Math.round((disc / gross) * 100);
  void getRawTelegramConfig(storeId).then(({ config }) => {
    if (!config.enabled || !config.alertOnBigDiscount || pct < config.bigDiscountPercent) return;
    const fmt = (n) => `${new Intl.NumberFormat("uz-UZ").format(Math.round(n))} so'm`;
    void notifyStoreAlert(
      storeId,
      "big_discount",
      [
        `⚠️ <b>Katta chegirma berildi (${pct}%)</b>`,
        `👤 Xodim: <b>${escapeTgHtml(user?.name || "Sotuvchi")}</b>`,
        `🧾 Sotuv: <code>${escapeTgHtml(sale.id)}</code>`,
        `💰 Jami: <b>${fmt(sale.total)}</b> (Chegirma: ${fmt(disc)})`,
      ].join("\n"),
    );
  });
}

export function triggerSaleDeleteAlert(storeId, user, id, total) {
  const formatted = new Intl.NumberFormat("uz-UZ").format(Number(total || 0));
  void notifyStoreAlert(
    storeId,
    "sale_delete",
    [
      `🚨 <b>Shubhali amal: Sotuv o'chirildi</b>`,
      `👤 O'chirdi: <b>${escapeTgHtml(user?.name || "Xodim")}</b>`,
      `🧾 Sotuv ID: <code>${escapeTgHtml(id)}</code>`,
      `💰 Summa: <b>${formatted} so'm</b>`,
    ].join("\n"),
  );
}

export async function createSaleDirectFallback(
  sale,
  items,
  dbSaleMeta,
  storeId = DEFAULT_STORE_ID,
) {
  if (!isSupabaseConfigured) return;

  await safeSupabaseInsertWithBranch("sales", { ...dbSaleMeta, store_id: storeId });

  if (items && items.length > 0) {
    const dbItems = items.map((item) => ({
      sale_id: sale.id,
      product_id: item.productId,
      product_name: item.productName || null,
      qty: item.qty,
      price: item.price,
      buy_price: item.buyPrice || 0,
    }));
    const { error: itemsInsertError } = await supabaseClient.from("sale_items").insert(dbItems);
    if (itemsInsertError) console.warn("Failed to insert sale_items:", itemsInsertError.message);

    await applyBranchStockDelta(storeId, sale.branch || "Asosiy ombor", itemsToDeltas(items, -1), {
      alreadyAdjustedTotal: false,
    });
  }

  if (sale.customerId) {
    const { data: c } = await supabaseClient
      .from("customers")
      .select("debt, total_purchases")
      .eq("id", sale.customerId)
      .eq("store_id", storeId)
      .single();
    if (c) {
      const debtDelta =
        sale.paymentType === "Qarz" ? Math.max(0, sale.total - (sale.paid || 0)) : 0;
      await supabaseClient
        .from("customers")
        .update({
          debt: (c.debt || 0) + debtDelta,
          total_purchases: (c.total_purchases || 0) + sale.total,
        })
        .eq("id", sale.customerId)
        .eq("store_id", storeId);
    }
  }
}

export async function revertSaleInventoryAndDebt(oldSale, oldItems) {
  if (!isSupabaseConfigured) return;

  if (oldItems && oldItems.length > 0) {
    for (const oi of oldItems) {
      await supabaseClient.rpc("increment_product_qty", {
        p_id: oi.product_id,
        p_qty: oi.qty,
      });
    }
    await applyBranchStockDelta(
      oldSale.store_id || DEFAULT_STORE_ID,
      oldSale.branch || "Asosiy ombor",
      itemsToDeltas(oldItems, +1),
      { alreadyAdjustedTotal: true },
    );
  }

  if (oldSale.customer_id) {
    const oldDebtDelta =
      oldSale.payment_type === "Qarz" ? Math.max(0, oldSale.total - (oldSale.paid || 0)) : 0;
    await supabaseClient.rpc("decrement_customer_debt", {
      c_id: oldSale.customer_id,
      delta_debt: oldDebtDelta,
      delta_purchases: oldSale.total,
    });
  }
}
