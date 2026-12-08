import {
  isSupabaseConfigured,
  supabaseClient,
  readLocalDb,
  writeLocalDb,
  clearCached,
} from "../lib/db.js";
import { toDbProduct } from "../lib/mappers.js";
import { belongsToStore, storeCacheKey, DEFAULT_STORE_ID } from "../lib/tenant.js";
import { recordPriceChanges } from "./priceHistoryService.js";

export async function adjustSupplierDebtSafe(supplierId, delta, storeId = DEFAULT_STORE_ID) {
  if (!supplierId || !delta) return;
  if (isSupabaseConfigured) {
    try {
      await supabaseClient.rpc("adjust_supplier_debt", {
        s_id: supplierId,
        delta,
      });
    } catch {
      const { data: s } = await supabaseClient
        .from("suppliers")
        .select("debt")
        .eq("id", supplierId)
        .eq("store_id", storeId)
        .single();
      if (s) {
        await supabaseClient
          .from("suppliers")
          .update({ debt: Math.max(0, (s.debt || 0) + delta) })
          .eq("id", supplierId)
          .eq("store_id", storeId);
      }
    }
  } else {
    const db = readLocalDb();
    db.suppliers = (db.suppliers || []).map((s) =>
      s.id === supplierId && belongsToStore(s, storeId)
        ? { ...s, debt: Math.max(0, (s.debt || 0) + delta) }
        : s,
    );
    writeLocalDb(db);
    await clearCached(storeCacheKey(storeId, "suppliers"));
  }
}

export async function applyIncomingBatch(ids, user, storeId = DEFAULT_STORE_ID) {
  const idSet = new Set(ids);
  let appliedCount = 0;

  if (isSupabaseConfigured) {
    const { data: items, error: fetchErr } = await supabaseClient
      .from("incoming")
      .select("*")
      .eq("store_id", storeId)
      .in("id", ids);
    if (fetchErr) throw fetchErr;

    for (const item of items || []) {
      if (item.status === "applied") continue;

      await supabaseClient.rpc("increment_product_qty", {
        p_id: item.product_id,
        p_qty: Number(item.qty || 0),
      });

      // Tovar narxini yangilash va narx tarixini yozish
      if (item.buy_price) {
        try {
          const { data: beforeProd } = await supabaseClient
            .from("products")
            .select("*")
            .eq("id", item.product_id)
            .eq("store_id", storeId)
            .maybeSingle();

          const prodUpdates = { buy_price: Number(item.buy_price) };
          if (item.buy_price_usd) prodUpdates.buy_price_usd = Number(item.buy_price_usd);
          if (item.currency) prodUpdates.currency = item.currency;
          await supabaseClient
            .from("products")
            .update(prodUpdates)
            .eq("id", item.product_id)
            .eq("store_id", storeId);

          if (beforeProd) {
            await recordPriceChanges(
              item.product_id,
              beforeProd.name || item.product_id,
              beforeProd,
              prodUpdates,
              user,
              storeId,
            );
          }
        } catch (err) {
          console.error("Failed to update product buy price on incoming apply:", err);
        }
      }

      try {
        await supabaseClient
          .from("incoming")
          .update({ status: "applied" })
          .eq("id", item.id)
          .eq("store_id", storeId);
      } catch {
        // column might not exist yet
      }
      appliedCount++;
    }

    await Promise.all([
      clearCached(storeCacheKey(storeId, "incoming")),
      clearCached(storeCacheKey(storeId, "products")),
    ]);
    return appliedCount;
  } else {
    const db = readLocalDb();
    const priceLogs = [];

    for (const inc of db.incoming || []) {
      if (belongsToStore(inc, storeId) && idSet.has(inc.id) && inc.status !== "applied") {
        inc.status = "applied";
        db.products = (db.products || []).map((p) => {
          if (p.id === inc.productId && belongsToStore(p, storeId)) {
            const beforeDb = toDbProduct(p);
            const updated = {
              ...p,
              quantity: (p.quantity || 0) + inc.qty,
              buyPrice: inc.buyPrice > 0 ? inc.buyPrice : p.buyPrice,
            };
            if (inc.buyPriceUsd !== undefined) updated.buyPriceUsd = inc.buyPriceUsd;
            if (inc.currency) updated.currency = inc.currency;
            if (inc.buyPrice > 0) {
              priceLogs.push({
                id: p.id,
                name: p.name,
                beforeDb,
                afterDb: toDbProduct(updated),
              });
            }
            return updated;
          }
          return p;
        });
        appliedCount++;
      }
    }

    writeLocalDb(db);
    for (const log of priceLogs) {
      await recordPriceChanges(log.id, log.name, log.beforeDb, log.afterDb, user, storeId);
    }
    await Promise.all([
      clearCached(storeCacheKey(storeId, "incoming")),
      clearCached(storeCacheKey(storeId, "products")),
    ]);
    return appliedCount;
  }
}
