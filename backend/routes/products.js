import express from "express";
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
import {
  getStoreId,
  getUserBranch,
  isHeadStorePrivileged,
  belongsToStore,
  withStoreId,
  storeCacheKey,
} from "../lib/tenant.js";
import { validate, productSchema } from "../lib/validators.js";
import { authenticateToken, requirePermission } from "../middleware/auth.js";
import { recordPriceChanges, fetchPriceHistory } from "../services/priceHistoryService.js";
import {
  safeSupabaseProductUpsert,
  findExistingProduct,
  bulkImportProducts,
} from "../services/productService.js";
import { escapeTgHtml } from "../lib/telegram.js";
import {
  formatSomPlain,
  notifyStoreOperation,
  recordDeleteAuditAndAlert,
  requireDeleteReason,
} from "../lib/storeActivity.js";

const router = express.Router();

function stripCostFromProduct(p) {
  if (!p) return p;
  return { ...p, buyPrice: 0, buyPriceUsd: 0 };
}

function applyCostVisibility(items, canSeeCost) {
  if (canSeeCost) return items;
  return (items || []).map(stripCostFromProduct);
}

// ─────────────── GET PRODUCTS (with pagination & filters) ───────────────
router.get("/", authenticateToken, requirePermission("/products"), async (req, res) => {
  const storeId = getStoreId(req);
  const canSeeCost = isHeadStorePrivileged(req.user);
  const page = Math.max(Number(req.query.page) || 1, 1);
  const limit = Math.min(Math.max(Number(req.query.limit) || 50, 1), 200);
  const search = String(req.query.search || "").trim();
  const category = String(req.query.category || "").trim();
  const vehicle = String(req.query.vehicle || "").trim();
  const pagedRequest = ["page", "limit", "search", "category", "vehicle"].some(
    (key) => key in req.query,
  );
  const cacheKey = pagedRequest ? null : storeCacheKey(storeId, "products");
  try {
    if (cacheKey) {
      const cached = await getCached(cacheKey);
      if (cached) {
        const list = Array.isArray(cached) ? cached : cached.items || [];
        return res.json(applyCostVisibility(list, canSeeCost));
      }
    }

    if (isSupabaseConfigured) {
      let data;
      let count = 0;
      if (pagedRequest) {
        let query = supabaseClient
          .from("products")
          .select("*", { count: "exact" })
          .eq("store_id", storeId)
          .order("created_at", { ascending: false })
          .range((page - 1) * limit, (page - 1) * limit + limit - 1);
        if (search)
          query = query.or(
            `name.ilike.%${search}%,barcode.ilike.%${search}%,sku.ilike.%${search}%,category.ilike.%${search}%,vehicle.ilike.%${search}%,description.ilike.%${search}%`,
          );
        if (category) query = query.eq("category", category);
        if (vehicle) query = query.ilike("vehicle", `%${vehicle}%`);
        const resQuery = await query;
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
      const result = {
        items: visibleItems,
        page,
        limit,
        total: count || 0,
        pages: Math.ceil((count || 0) / limit),
      };
      if (cacheKey) await setCached(cacheKey, mapped);
      res.json(pagedRequest ? result : visibleItems);
    } else {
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
      const visibleSlice = applyCostVisibility(filtered.slice(start, start + limit), canSeeCost);
      const result = {
        items: visibleSlice,
        page,
        limit,
        total: filtered.length,
        pages: Math.ceil(filtered.length / limit),
      };
      if (cacheKey) await setCached(cacheKey, filtered);
      res.json(pagedRequest ? result : applyCostVisibility(filtered, canSeeCost));
    }
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// ─────────────── POST CREATE PRODUCT ───────────────
router.post(
  "/",
  authenticateToken,
  requirePermission("/products"),
  validate(productSchema),
  async (req, res) => {
    if (getUserBranch(req)) {
      return res.status(403).json({ error: "Tovarlar va narxlarni faqat Bosh do'kon boshqaradi" });
    }
    const storeId = getStoreId(req);
    const p = {
      ...req.body,
      id: req.body.id || `prd_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
    };
    try {
      if (isSupabaseConfigured) {
        let dbObj = { ...toDbProduct(p), store_id: storeId };
        const existing = await findExistingProduct(dbObj.name, dbObj.vehicle, storeId);

        if (existing) {
          const oldQty = Number(existing.quantity) || 0;
          const addedQty = Number(dbObj.quantity) || 0;
          const newQty = oldQty + addedQty;

          const updateObj = {
            quantity: newQty,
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

          await recordPriceChanges(
            existing.id,
            existing.name,
            existing,
            updateObj,
            req.user,
            storeId,
          );
          await clearCached(storeCacheKey(storeId, "products"));
          const { data: freshUpdated } = await supabaseClient
            .from("products")
            .select("*")
            .eq("id", existing.id)
            .maybeSingle();
          return res.json(toFeProduct(freshUpdated || updated));
        }

        const { data, error } = await safeSupabaseProductUpsert("insert", null, dbObj);

        if (error) {
          console.error(
            "❌ [Products POST] Supabase xatolik:",
            error.message,
            error.details,
            error.hint,
          );
          throw error;
        }
        await recordPriceChanges(data.id, data.name, null, dbObj, req.user, storeId);
        await clearCached(storeCacheKey(storeId, "products"));
        const feCreated = toFeProduct(data);
        notifyStoreOperation(storeId, req.user, {
          icon: "📦",
          title: "Yangi tovar qo'shildi",
          lines: [
            `🏷 Nomi: <b>${escapeTgHtml(feCreated.name)}</b>`,
            `🔢 Miqdor: <b>${Number(feCreated.quantity || 0)} dona</b>`,
            `💵 Sotish narxi: <b>${formatSomPlain(feCreated.sellPrice || 0)}</b>`,
          ],
        });
        res.json(feCreated);
      } else {
        const db = readLocalDb();
        if (!db.products) db.products = [];
        const pName = (p.name || "").trim().toLowerCase();
        const pVeh = (p.vehicle || "").trim().toLowerCase();
        const existingIdx = db.products.findIndex(
          (item) =>
            belongsToStore(item, storeId) &&
            (item.name || "").trim().toLowerCase() === pName &&
            (item.vehicle || "").trim().toLowerCase() === pVeh,
        );

        if (existingIdx !== -1) {
          const ext = db.products[existingIdx];
          const addedQty = Number(p.quantity) || 0;
          if (p.buyPrice > 0) ext.buyPrice = p.buyPrice;
          if (p.buyPriceUsd > 0) ext.buyPriceUsd = p.buyPriceUsd;
          if (p.sellPrice > 0) ext.sellPrice = p.sellPrice;
          if (p.sellPriceUsd > 0) ext.sellPriceUsd = p.sellPriceUsd;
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
            req.user,
            storeId,
          );
          await clearCached(storeCacheKey(storeId, "products"));
          return res.json(updatedLocal);
        }

        const storedProduct = withStoreId(p, storeId);
        db.products.unshift(storedProduct);
        writeLocalDb(db);
        const dbObj = toDbProduct(storedProduct);
        await recordPriceChanges(
          storedProduct.id,
          storedProduct.name,
          null,
          dbObj,
          req.user,
          storeId,
        );
        await clearCached(storeCacheKey(storeId, "products"));
        res.json(storedProduct);
      }
    } catch (error) {
      console.error("❌ [Products POST] Xatolik:", error.message);
      res.status(500).json({ error: error.message });
    }
  },
);

// ─────────────── PUT UPDATE PRODUCT ───────────────
router.put(
  "/:id",
  authenticateToken,
  requirePermission("/products"),
  validate(productSchema.partial()),
  async (req, res) => {
    if (getUserBranch(req)) {
      return res
        .status(403)
        .json({ error: "Tovarlar va narxlarni faqat Bosh do'kon tahrirlay oladi" });
    }
    const { id } = req.params;
    const storeId = getStoreId(req);
    const updates = req.body;
    try {
      if (isSupabaseConfigured) {
        const { data: before } = await supabaseClient
          .from("products")
          .select("*")
          .eq("id", id)
          .eq("store_id", storeId)
          .maybeSingle();
        if (!before) return res.status(404).json({ error: "Tovar topilmadi" });

        let dbObj = toDbProduct(updates);
        delete dbObj.id;
        const { data, error } = await safeSupabaseProductUpsert("update", id, dbObj, storeId);

        if (error) {
          console.error(
            "❌ [Products PUT] Supabase xatolik:",
            error.message,
            error.details,
            error.hint,
          );
          throw error;
        }
        await recordPriceChanges(id, data.name, before, dbObj, req.user, storeId);
        await clearCached(storeCacheKey(storeId, "products"));
        res.json(toFeProduct(data));
      } else {
        const db = readLocalDb();
        const before = (db.products || []).find((x) => x.id === id && belongsToStore(x, storeId));
        if (!before) return res.status(404).json({ error: "Tovar topilmadi" });
        const beforeDb = toDbProduct(before);
        db.products = db.products.map((x) =>
          x.id === id && belongsToStore(x, storeId) ? { ...x, ...updates, storeId } : x,
        );
        writeLocalDb(db);
        const updated = db.products.find((x) => x.id === id && belongsToStore(x, storeId));
        const dbObj = toDbProduct(updates);
        await recordPriceChanges(id, updated?.name || id, beforeDb, dbObj, req.user, storeId);
        await clearCached(storeCacheKey(storeId, "products"));
        res.json(updated);
      }
    } catch (error) {
      console.error("❌ [Products PUT] Xatolik:", error.message);
      res.status(500).json({ error: error.message });
    }
  },
);

// ─────────────── DELETE PRODUCT ───────────────
router.delete(
  "/:id",
  authenticateToken,
  requirePermission("/products"),
  requireDeleteReason,
  async (req, res) => {
    if (getUserBranch(req)) {
      return res.status(403).json({ error: "Tovarlarni faqat Bosh do'kon o'chira oladi" });
    }
    const { id } = req.params;
    const storeId = getStoreId(req);
    try {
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
        recordDeleteAuditAndAlert(req, {
          storeId,
          entity: "product",
          entityId: id,
          label: prodRow?.name ? `Tovar: ${prodRow.name}` : `Tovar (${id})`,
          alertKind: "product_delete",
          extraLines: prodRow ? [`📦 Qoldiq: <b>${Number(prodRow.quantity || 0)} dona</b>`] : [],
        });
        res.json({ success: true });
      } else {
        const db = readLocalDb();
        const prodRow = (db.products || []).find((x) => x.id === id && belongsToStore(x, storeId));
        db.products = (db.products || []).filter(
          (x) => !(x.id === id && belongsToStore(x, storeId)),
        );
        writeLocalDb(db);
        await clearCached(storeCacheKey(storeId, "products"));
        recordDeleteAuditAndAlert(req, {
          storeId,
          entity: "product",
          entityId: id,
          label: prodRow?.name ? `Tovar: ${prodRow.name}` : `Tovar (${id})`,
          alertKind: "product_delete",
          extraLines: prodRow ? [`📦 Qoldiq: <b>${Number(prodRow.quantity || 0)} dona</b>`] : [],
        });
        res.json({ success: true });
      }
    } catch (error) {
      res.status(500).json({ error: error.message });
    }
  },
);

// ─────────────── PRICE HISTORY ROUTES ───────────────
router.get("/price-history", authenticateToken, async (req, res) => {
  const storeId = getStoreId(req);
  try {
    const list = await fetchPriceHistory(req.query.productId, req.query.limit, storeId);
    res.json(list);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

router.get("/:id/price-history", authenticateToken, async (req, res) => {
  const storeId = getStoreId(req);
  try {
    const list = await fetchPriceHistory(req.params.id, req.query.limit, storeId);
    res.json(list);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// ─────────────── BULK IMPORT ───────────────
router.post("/import", authenticateToken, requirePermission("/products"), async (req, res) => {
  if (getUserBranch(req)) {
    return res
      .status(403)
      .json({ error: "Tovarlarni import qilish faqat Bosh do'kon uchun ruxsat etilgan" });
  }
  const storeId = getStoreId(req);
  const items = Array.isArray(req.body.items) ? req.body.items : [];
  if (!items.length) return res.status(400).json({ error: "Import ro'yxati bo'sh" });
  if (items.length > 20000) {
    return res
      .status(413)
      .json({ error: "Bir importda ko'pi bilan 20000 ta mahsulot yuborish mumkin" });
  }

  const result = await bulkImportProducts(items, req.user, storeId);
  res.json(result);
});

export default router;
