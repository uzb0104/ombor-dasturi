import {
  clearCached,
  isSupabaseConfigured,
  readLocalDb,
  supabaseClient,
  writeLocalDb,
} from "../../lib/db.js";
import { toFeProduct } from "../../lib/mappers.js";
import { belongsToStore, storeCacheKey } from "../../lib/tenant.js";
import { getStoreBranchNames, isBranchStockColMissing } from "../../lib/branchDb.js";
import { applyBranchStockMove, toFeTransfer } from "../../lib/branchStock.js";

export function isTransfersTableMissing(error) {
  if (!error) return false;
  return (
    error.code === "42P01" ||
    error.code === "PGRST205" ||
    String(error.message || "").includes("stock_transfers")
  );
}

export async function clearTransferCaches(storeId) {
  await Promise.all([
    clearCached(storeCacheKey(storeId, "transfers")),
    clearCached(storeCacheKey(storeId, "products")),
  ]);
}

export function aggregateItems(items) {
  const byProduct = new Map();
  for (const item of items) {
    const prev = byProduct.get(item.productId);
    if (prev) {
      prev.qty += Number(item.qty) || 0;
    } else {
      byProduct.set(item.productId, {
        productId: item.productId,
        productName: item.productName || "",
        sku: item.sku || null,
        qty: Number(item.qty) || 0,
      });
    }
  }
  return Array.from(byProduct.values());
}

export async function findTransferById(storeId, id) {
  if (isSupabaseConfigured) {
    const { data, error } = await supabaseClient
      .from("stock_transfers")
      .select("*")
      .eq("id", id)
      .eq("store_id", storeId)
      .maybeSingle();
    if (error) throw error;
    return toFeTransfer(data);
  }
  const db = readLocalDb();
  const found = (db.stock_transfers || []).find((x) => x.id === id && belongsToStore(x, storeId));
  return toFeTransfer(found);
}

export async function enrichPendingItems(storeId, items) {
  const finalItems = aggregateItems(items);
  if (isSupabaseConfigured) {
    const ids = finalItems.map((x) => x.productId);
    const { data: prodRows } = await supabaseClient
      .from("products")
      .select("id,name,sku")
      .eq("store_id", storeId)
      .in("id", ids);
    const pMap = new Map((prodRows || []).map((r) => [r.id, r]));
    return finalItems.map((it) => {
      const p = pMap.get(it.productId);
      return {
        ...it,
        productName: it.productName || p?.name || "",
        sku: it.sku ?? p?.sku ?? null,
      };
    });
  }
  const db = readLocalDb();
  const pMap = new Map(
    (db.products || []).filter((p) => belongsToStore(p, storeId)).map((p) => [p.id, p]),
  );
  return finalItems.map((it) => {
    const p = pMap.get(it.productId);
    return {
      ...it,
      productName: it.productName || p?.name || "",
      sku: it.sku ?? p?.sku ?? null,
    };
  });
}

export async function executeStockMovement(storeId, items, fromBranch, toBranch) {
  const branches = await getStoreBranchNames(storeId);
  const grouped = aggregateItems(items);

  if (isSupabaseConfigured) {
    const ids = grouped.map((x) => x.productId);
    const { data: prodRows, error: prodErr } = await supabaseClient
      .from("products")
      .select("*")
      .eq("store_id", storeId)
      .in("id", ids);
    if (prodErr) throw prodErr;

    const prodMap = new Map((prodRows || []).map((r) => [r.id, toFeProduct(r)]));
    const plannedUpdates = [];

    for (const item of grouped) {
      const product = prodMap.get(item.productId);
      if (!product) {
        return {
          status: 404,
          error: `Tovar topilmadi (${item.productName || item.productId})`,
        };
      }
      if (!item.productName) item.productName = product.name;
      if (!item.sku && product.sku) item.sku = product.sku;

      const moved = applyBranchStockMove(product, branches, fromBranch, toBranch, item.qty);
      if (!moved.ok) {
        return { status: 400, error: moved.error };
      }
      plannedUpdates.push({ id: product.id, branchStock: moved.branchStock });
    }

    const updatedProducts = [];
    for (const upd of plannedUpdates) {
      const { data: savedRow, error: updErr } = await supabaseClient
        .from("products")
        .update({ branch_stock: upd.branchStock })
        .eq("id", upd.id)
        .eq("store_id", storeId)
        .select()
        .single();
      if (updErr) {
        if (isBranchStockColMissing(updErr)) {
          return {
            status: 400,
            error:
              "products jadvalida branch_stock ustuni topilmadi. Avval 09_transfers_and_branch_stock.sql migratsiyasini ishga tushiring.",
          };
        }
        throw updErr;
      }
      updatedProducts.push(toFeProduct(savedRow));
    }

    return { ok: true, items: grouped, updatedProducts };
  }

  const db = readLocalDb();
  if (!db.products) db.products = [];
  const plannedUpdates = [];

  for (const item of grouped) {
    const idx = db.products.findIndex((p) => p.id === item.productId && belongsToStore(p, storeId));
    if (idx === -1) {
      return {
        status: 404,
        error: `Tovar topilmadi (${item.productName || item.productId})`,
      };
    }
    const product = db.products[idx];
    if (!item.productName) item.productName = product.name;
    if (!item.sku && product.sku) item.sku = product.sku;

    const moved = applyBranchStockMove(product, branches, fromBranch, toBranch, item.qty);
    if (!moved.ok) {
      return { status: 400, error: moved.error };
    }
    plannedUpdates.push({ idx, branchStock: moved.branchStock });
  }

  const updatedProducts = [];
  for (const upd of plannedUpdates) {
    db.products[upd.idx] = {
      ...db.products[upd.idx],
      branchStock: upd.branchStock,
    };
    updatedProducts.push(db.products[upd.idx]);
  }
  writeLocalDb(db);
  return { ok: true, items: grouped, updatedProducts };
}
