import {
  isSupabaseConfigured,
  supabaseClient,
  readLocalDb,
  writeLocalDb,
  clearCached,
} from "../lib/db.js";
import { toDbProduct } from "../lib/mappers.js";
import { belongsToStore, belongsToBranch, storeCacheKey, DEFAULT_STORE_ID } from "../lib/tenant.js";
import { applyBranchStockDelta } from "../lib/branchDb.js";
import { recordPriceChanges } from "./priceHistoryService.js";

export async function clearIncomingCaches(storeId) {
  await Promise.all([
    clearCached(storeCacheKey(storeId, "incoming")),
    clearCached(storeCacheKey(storeId, "products")),
  ]);
}

export async function syncAppliedIncomingEdit(storeId, oldFe, newFe, localDb = null) {
  if (oldFe.status !== "applied") return;
  const oldBranch = oldFe.branch || "Asosiy ombor";
  const newBranch = newFe.branch || oldBranch;

  if (localDb) {
    if (oldFe.productId === newFe.productId) {
      await applyBranchStockDelta(
        storeId,
        newBranch,
        { [newFe.productId]: newFe.qty - oldFe.qty },
        { alreadyAdjustedTotal: false, localDb },
      );
    } else {
      await applyBranchStockDelta(
        storeId,
        oldBranch,
        { [oldFe.productId]: -oldFe.qty },
        { alreadyAdjustedTotal: false, localDb },
      );
      await applyBranchStockDelta(
        storeId,
        newBranch,
        { [newFe.productId]: newFe.qty },
        { alreadyAdjustedTotal: false, localDb },
      );
    }
    return;
  }

  if (oldFe.productId === newFe.productId) {
    const qtyDiff = newFe.qty - oldFe.qty;
    if (qtyDiff > 0) {
      await supabaseClient.rpc("increment_product_qty", { p_id: newFe.productId, p_qty: qtyDiff });
    } else if (qtyDiff < 0) {
      await supabaseClient.rpc("decrement_product_qty", {
        p_id: newFe.productId,
        p_qty: Math.abs(qtyDiff),
      });
    }
    if (qtyDiff !== 0) {
      await applyBranchStockDelta(
        storeId,
        newBranch,
        { [newFe.productId]: qtyDiff },
        { alreadyAdjustedTotal: true },
      );
    }
  } else {
    await supabaseClient.rpc("decrement_product_qty", { p_id: oldFe.productId, p_qty: oldFe.qty });
    await supabaseClient.rpc("increment_product_qty", { p_id: newFe.productId, p_qty: newFe.qty });
    await applyBranchStockDelta(
      storeId,
      oldBranch,
      { [oldFe.productId]: -oldFe.qty },
      { alreadyAdjustedTotal: true },
    );
    await applyBranchStockDelta(
      storeId,
      newBranch,
      { [newFe.productId]: newFe.qty },
      { alreadyAdjustedTotal: true },
    );
  }
}

export async function adjustSupplierDebtSafe(
  supplierId,
  delta,
  storeId = DEFAULT_STORE_ID,
  localDb = null,
) {
  if (!supplierId || !delta) return;
  if (isSupabaseConfigured) {
    try {
      const { error } = await supabaseClient.rpc("adjust_supplier_debt", {
        s_id: supplierId,
        delta,
      });
      if (error) throw error;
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
          .update({ debt: Math.max(0, Number(s.debt || 0) + delta) })
          .eq("id", supplierId)
          .eq("store_id", storeId);
      }
    }
    await clearCached(storeCacheKey(storeId, "suppliers"));
  } else {
    const db = localDb || readLocalDb();
    db.suppliers = (db.suppliers || []).map((s) =>
      s.id === supplierId && belongsToStore(s, storeId)
        ? { ...s, debt: Math.max(0, Number(s.debt || 0) + delta) }
        : s,
    );
    if (!localDb) {
      writeLocalDb(db);
      await clearCached(storeCacheKey(storeId, "suppliers"));
    }
  }
}

export async function applyIncomingBatch(
  ids,
  user,
  storeId = DEFAULT_STORE_ID,
  callerBranch = null,
) {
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
      if (callerBranch && !belongsToBranch(item, callerBranch)) continue;

      await supabaseClient.rpc("increment_product_qty", {
        p_id: item.product_id,
        p_qty: Number(item.qty || 0),
      });
      await applyBranchStockDelta(
        storeId,
        item.branch || "Asosiy ombor",
        { [item.product_id]: Number(item.qty || 0) },
        { alreadyAdjustedTotal: true },
      );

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

    await clearIncomingCaches(storeId);
    return appliedCount;
  } else {
    const db = readLocalDb();
    const priceLogs = [];

    for (const inc of db.incoming || []) {
      if (
        belongsToStore(inc, storeId) &&
        belongsToBranch(inc, callerBranch) &&
        idSet.has(inc.id) &&
        inc.status !== "applied"
      ) {
        inc.status = "applied";
        db.products = (db.products || []).map((p) => {
          if (p.id === inc.productId && belongsToStore(p, storeId)) {
            const beforeDb = toDbProduct(p);
            const updated = {
              ...p,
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
        await applyBranchStockDelta(
          storeId,
          inc.branch || "Asosiy ombor",
          { [inc.productId]: Number(inc.qty || 0) },
          { alreadyAdjustedTotal: false, localDb: db },
        );
        appliedCount++;
      }
    }

    writeLocalDb(db);
    for (const log of priceLogs) {
      await recordPriceChanges(log.id, log.name, log.beforeDb, log.afterDb, user, storeId);
    }
    await clearIncomingCaches(storeId);
    return appliedCount;
  }
}
