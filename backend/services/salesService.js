import { isSupabaseConfigured, supabaseClient, clearCached } from "../lib/db.js";
import { belongsToStore, DEFAULT_STORE_ID, storeCacheKey } from "../lib/tenant.js";
import { applyBranchStockDelta, safeSupabaseInsertWithBranch } from "../lib/branchDb.js";
import { escapeTgHtml, getRawTelegramConfig, notifyStoreAlert } from "../lib/telegram.js";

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
