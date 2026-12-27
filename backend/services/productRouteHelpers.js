import {
  isSupabaseConfigured,
  supabaseClient,
  readLocalDb,
  writeLocalDb,
  getCached,
  setCached,
  clearCached,
  fetchAllSupabaseRows,
} from "../lib/db.js";
import { toFeProduct, toDbProduct } from "../lib/mappers.js";
import { applyBranchStockDelta, getStoreBranchNames } from "../lib/branchDb.js";
import { belongsToStore, withStoreId, storeCacheKey } from "../lib/tenant.js";
import { recordPriceChanges } from "./priceHistoryService.js";
import { safeSupabaseProductUpsert, findExistingProduct } from "./productService.js";
import { escapeTgHtml } from "../lib/telegram.js";
import { formatSomPlain, notifyStoreOperation } from "../lib/storeActivity.js";

export function stripCostFromProduct(p) {
  if (!p) return p;
  return { ...p, buyPrice: 0, buyPriceUsd: 0 };
}

export function applyCostVisibility(items, canSeeCost) {
  if (canSeeCost) return items;
  return (items || []).map(stripCostFromProduct);
}

/** Fetches filtered/paginated or full store product list with caching and cost stripping. */
export async function queryStoreProducts({ storeId, canSeeCost, query }) {
  const page = Math.max(Number(query.page) || 1, 1);
  const limit = Math.min(Math.max(Number(query.limit) || 50, 1), 200);
  const search = String(query.search || "").trim();
  const category = String(query.category || "").trim();
  const vehicle = String(query.vehicle || "").trim();
  const pagedRequest = ["page", "limit", "search", "category", "vehicle"].some(
    (key) => key in query,
  );
  const cacheKey = pagedRequest ? null : storeCacheKey(storeId, "products");

  if (cacheKey) {
    const cached = await getCached(cacheKey);
    if (cached) {
      const list = Array.isArray(cached) ? cached : cached.items || [];
      return applyCostVisibility(list, canSeeCost);
    }
  }

  if (isSupabaseConfigured) {
    let data;
    let count = 0;
    if (pagedRequest) {
      let sbQuery = supabaseClient
        .from("products")
        .select("*", { count: "exact" })
        .eq("store_id", storeId)
        .order("created_at", { ascending: false })
        .range((page - 1) * limit, (page - 1) * limit + limit - 1);
      if (search) {
        const safeSearch = String(search)
          .replace(/[,()\\]/g, " ")
          .trim();
        if (safeSearch) {
          sbQuery = sbQuery.or(
            `name.ilike.%${safeSearch}%,barcode.ilike.%${safeSearch}%,sku.ilike.%${safeSearch}%,category.ilike.%${safeSearch}%,vehicle.ilike.%${safeSearch}%,description.ilike.%${safeSearch}%`,
          );
        }
      }
      if (category) sbQuery = sbQuery.eq("category", category);
      if (vehicle) sbQuery = sbQuery.ilike("vehicle", `%${vehicle}%`);
      const resQuery = await sbQuery;
      if (resQuery.error) throw resQuery.error;
      data = resQuery.data;
      count = resQuery.count || 0;
    } else {
      const resAll = await fetchAllSupabaseRows((from, to) =>
        supabaseClient
          .from("products")
          .select("*")
          .eq("store_id", storeId)
          .order("created_at", { ascending: false })
          .range(from, to),
      );
      if (resAll.error) throw resAll.error;
      data = resAll.data;
      count = data.length;
    }

    const mapped = (data || []).map(toFeProduct);
    const visibleItems = applyCostVisibility(mapped, canSeeCost);
    if (cacheKey) await setCached(cacheKey, mapped);
    return pagedRequest
      ? {
          items: visibleItems,
          page,
          limit,
          total: count || 0,
          pages: Math.ceil((count || 0) / limit),
        }
      : visibleItems;
  }

  const db = readLocalDb();
  const storeProducts = (Array.isArray(db.products) ? db.products : []).filter((p) =>
    belongsToStore(p, storeId),
  );
  const filtered = storeProducts.filter(
    (p) =>
      (!search ||
        [
          p.name,
          p.barcode,
          p.sku,
          p.category,
          p.vehicle,
          ...(Array.isArray(p.vehicles) ? p.vehicles : []),
          p.description,
          p.attributes?.unitBrand,
          p.attributes?.amperage,
          p.attributes?.voltage,
          p.attributes?.tireSize,
          p.attributes?.tireSeason,
          canSeeCost && p.buyPrice != null ? String(p.buyPrice) : "",
          p.sellPrice != null ? String(p.sellPrice) : "",
        ].some((v) =>
          String(v || "")
            .toLowerCase()
            .includes(search.toLowerCase()),
        )) &&
      (!category || p.category === category) &&
      (!vehicle ||
        p.vehicle === vehicle ||
        (p.vehicle && p.vehicle.includes(vehicle)) ||
        (Array.isArray(p.vehicles) && p.vehicles.includes(vehicle))),
  );
  const start = (page - 1) * limit;
  if (cacheKey) await setCached(cacheKey, filtered);
  return pagedRequest
    ? {
        items: applyCostVisibility(filtered.slice(start, start + limit), canSeeCost),
        page,
        limit,
        total: filtered.length,
        pages: Math.ceil(filtered.length / limit),
      }
    : applyCostVisibility(filtered, canSeeCost);
}

/** Creates a product or merges stock/pricing into an existing same-name+vehicle entry. */
export async function createOrMergeProduct({ storeId, productData, reqUser }) {
  if (isSupabaseConfigured) {
    const dbObj = { ...toDbProduct(productData), store_id: storeId };
    const existing = await findExistingProduct(dbObj.name, dbObj.vehicle, storeId);

    if (existing) {
      const oldQty = Number(existing.quantity) || 0;
      const addedQty = Number(dbObj.quantity) || 0;
      const updateObj = {
        quantity: oldQty + addedQty,
        buy_price: dbObj.buy_price > 0 ? dbObj.buy_price : existing.buy_price,
        buy_price_usd:
          (dbObj.buy_price_usd || 0) > 0 ? dbObj.buy_price_usd : existing.buy_price_usd,
        sell_price: dbObj.sell_price > 0 ? dbObj.sell_price : existing.sell_price,
        sell_price_usd:
          (dbObj.sell_price_usd || 0) > 0 ? dbObj.sell_price_usd : existing.sell_price_usd,
      };
      const { data: updated, error: uErr } = await safeSupabaseProductUpsert(
        "update",
        existing.id,
        updateObj,
        storeId,
      );
      if (uErr) throw uErr;

      if (addedQty !== 0) {
        const storeBranches = await getStoreBranchNames(storeId);
        await applyBranchStockDelta(
          storeId,
          storeBranches[0] || "Asosiy ombor",
          { [existing.id]: addedQty },
          { alreadyAdjustedTotal: true },
        );
      }

      await recordPriceChanges(existing.id, existing.name, existing, updateObj, reqUser, storeId);
      await clearCached(storeCacheKey(storeId, "products"));
      const { data: freshUpdated } = await supabaseClient
        .from("products")
        .select("*")
        .eq("id", existing.id)
        .maybeSingle();
      return toFeProduct(freshUpdated || updated);
    }

    const { data, error } = await safeSupabaseProductUpsert("insert", null, dbObj);
    if (error) throw error;
    await recordPriceChanges(data.id, data.name, null, dbObj, reqUser, storeId);
    await clearCached(storeCacheKey(storeId, "products"));
    const feCreated = toFeProduct(data);
    notifyStoreOperation(storeId, reqUser, {
      icon: "📦",
      title: "Yangi tovar qo'shildi",
      lines: [
        `🏷 Nomi: <b>${escapeTgHtml(feCreated.name)}</b>`,
        `🔢 Miqdor: <b>${Number(feCreated.quantity || 0)} dona</b>`,
        `💵 Sotish narxi: <b>${formatSomPlain(feCreated.sellPrice || 0)}</b>`,
      ],
    });
    return feCreated;
  }

  const db = readLocalDb();
  if (!db.products) db.products = [];
  const pName = (productData.name || "").trim().toLowerCase();
  const pVeh = (productData.vehicle || "").trim().toLowerCase();
  const existingIdx = db.products.findIndex(
    (item) =>
      belongsToStore(item, storeId) &&
      (item.name || "").trim().toLowerCase() === pName &&
      (item.vehicle || "").trim().toLowerCase() === pVeh,
  );

  if (existingIdx !== -1) {
    const ext = db.products[existingIdx];
    const addedQty = Number(productData.quantity) || 0;
    if (productData.buyPrice > 0) ext.buyPrice = productData.buyPrice;
    if (productData.buyPriceUsd > 0) ext.buyPriceUsd = productData.buyPriceUsd;
    if (productData.sellPrice > 0) ext.sellPrice = productData.sellPrice;
    if (productData.sellPriceUsd > 0) ext.sellPriceUsd = productData.sellPriceUsd;
    if (addedQty !== 0) {
      const storeBranches = await getStoreBranchNames(storeId);
      await applyBranchStockDelta(
        storeId,
        storeBranches[0] || "Asosiy ombor",
        { [ext.id]: addedQty },
        { alreadyAdjustedTotal: false, localDb: db },
      );
    }
    const updatedLocal = db.products[existingIdx];
    writeLocalDb(db);
    await recordPriceChanges(
      updatedLocal.id,
      updatedLocal.name,
      null,
      toDbProduct(updatedLocal),
      reqUser,
      storeId,
    );
    await clearCached(storeCacheKey(storeId, "products"));
    return updatedLocal;
  }

  const storedProduct = withStoreId(productData, storeId);
  db.products.unshift(storedProduct);
  writeLocalDb(db);
  await recordPriceChanges(
    storedProduct.id,
    storedProduct.name,
    null,
    toDbProduct(storedProduct),
    reqUser,
    storeId,
  );
  await clearCached(storeCacheKey(storeId, "products"));
  return storedProduct;
}

/** Updates a store product and records price change history. */
export async function updateStoreProduct({ storeId, id, updates, reqUser }) {
  if (isSupabaseConfigured) {
    const { data: before } = await supabaseClient
      .from("products")
      .select("*")
      .eq("id", id)
      .eq("store_id", storeId)
      .maybeSingle();
    if (!before) return null;

    const dbObj = toDbProduct(updates);
    delete dbObj.id;
    const { data, error } = await safeSupabaseProductUpsert("update", id, dbObj, storeId);
    if (error) throw error;
    await recordPriceChanges(id, data.name, before, dbObj, reqUser, storeId);
    await clearCached(storeCacheKey(storeId, "products"));
    return toFeProduct(data);
  }

  const db = readLocalDb();
  const before = (db.products || []).find((x) => x.id === id && belongsToStore(x, storeId));
  if (!before) return null;
  const beforeDb = toDbProduct(before);
  db.products = db.products.map((x) =>
    x.id === id && belongsToStore(x, storeId) ? { ...x, ...updates, storeId } : x,
  );
  writeLocalDb(db);
  const updated = db.products.find((x) => x.id === id && belongsToStore(x, storeId));
  await recordPriceChanges(
    id,
    updated?.name || id,
    beforeDb,
    toDbProduct(updates),
    reqUser,
    storeId,
  );
  await clearCached(storeCacheKey(storeId, "products"));
  return updated;
}

/** Deletes a product record and returns its snapshot for audit logging. */
export async function deleteStoreProduct({ storeId, id }) {
  if (isSupabaseConfigured) {
    const { data: prodRow } = await supabaseClient
      .from("products")
      .select("id,name,quantity")
      .eq("id", id)
      .eq("store_id", storeId)
      .maybeSingle();
    const { error } = await supabaseClient
      .from("products")
      .delete()
      .eq("id", id)
      .eq("store_id", storeId);
    if (error) throw error;
    await clearCached(storeCacheKey(storeId, "products"));
    return prodRow;
  }

  const db = readLocalDb();
  const prodRow = (db.products || []).find((x) => x.id === id && belongsToStore(x, storeId));
  db.products = (db.products || []).filter((x) => !(x.id === id && belongsToStore(x, storeId)));
  writeLocalDb(db);
  await clearCached(storeCacheKey(storeId, "products"));
  return prodRow;
}
