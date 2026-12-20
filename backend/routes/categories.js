import express from "express";
import {
  isSupabaseConfigured,
  supabaseClient,
  readLocalDb,
  writeLocalDb,
  getCached,
  setCached,
  clearCached,
} from "../lib/db.js";
import {
  belongsToStore,
  DEFAULT_STORE_CATEGORIES,
  getLocalStoreConstants,
  getStoreId,
  setLocalStoreConstants,
  storeCacheKey,
} from "../lib/tenant.js";
import { authenticateToken } from "../middleware/auth.js";
import { recordDeleteAuditAndAlert, requireDeleteReason } from "../lib/storeActivity.js";

const router = express.Router();

// GET ALL CATEGORIES
router.get("/", authenticateToken, async (req, res) => {
  const storeId = getStoreId(req);
  const cacheKey = storeCacheKey(storeId, "categories");
  try {
    const cached = await getCached(cacheKey);
    if (cached) return res.json(cached);

    if (isSupabaseConfigured) {
      const { data, error } = await supabaseClient
        .from("categories")
        .select("name")
        .eq("store_id", storeId)
        .order("name", { ascending: true });
      if (error) throw error;
      const resData = (data || [])
        .map((c) => c.name)
        .sort((a, b) => a.localeCompare(b, "uz", { sensitivity: "base" }));
      await setCached(cacheKey, resData);
      res.json(resData);
    } else {
      const db = readLocalDb();
      const cats = getLocalStoreConstants(db, "categories", storeId, DEFAULT_STORE_CATEGORIES)
        .slice()
        .sort((a, b) => a.localeCompare(b, "uz", { sensitivity: "base" }));
      await setCached(cacheKey, cats);
      res.json(cats);
    }
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// CREATE CATEGORY
router.post("/", authenticateToken, async (req, res) => {
  const storeId = getStoreId(req);
  const { name } = req.body;
  if (!name || !name.trim())
    return res.status(400).json({ error: "Kategoriya nomi kiritilishi shart" });
  try {
    const n = name.trim();
    if (isSupabaseConfigured) {
      const { data, error } = await supabaseClient
        .from("categories")
        .insert([{ store_id: storeId, name: n }])
        .select()
        .single();
      if (error) throw error;
      await Promise.all([
        clearCached(storeCacheKey(storeId, "categories")),
        clearCached(storeCacheKey(storeId, "constants")),
      ]);
      res.json(data);
    } else {
      const db = readLocalDb();
      const list = getLocalStoreConstants(db, "categories", storeId, DEFAULT_STORE_CATEGORIES);
      if (list.includes(n)) return res.status(400).json({ error: "Bu kategoriya mavjud" });
      setLocalStoreConstants(db, "categories", storeId, [...list, n]);
      writeLocalDb(db);
      await Promise.all([
        clearCached(storeCacheKey(storeId, "categories")),
        clearCached(storeCacheKey(storeId, "constants")),
      ]);
      res.json({ name: n });
    }
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// UPDATE CATEGORY
router.put("/:oldName", authenticateToken, async (req, res) => {
  const storeId = getStoreId(req);
  const oldName = decodeURIComponent(req.params.oldName);
  const { name: newName } = req.body;
  if (!newName || !newName.trim())
    return res.status(400).json({ error: "Yangi nom kiritilishi shart" });
  try {
    const n = newName.trim();
    if (isSupabaseConfigured) {
      const { data, error } = await supabaseClient
        .from("categories")
        .update({ name: n })
        .eq("store_id", storeId)
        .eq("name", oldName)
        .select()
        .single();
      if (error) throw error;

      await supabaseClient
        .from("products")
        .update({ category: n })
        .eq("store_id", storeId)
        .eq("category", oldName);

      await Promise.all([
        clearCached(storeCacheKey(storeId, "categories")),
        clearCached(storeCacheKey(storeId, "constants")),
        clearCached(storeCacheKey(storeId, "products")),
      ]);

      res.json(data);
    } else {
      const db = readLocalDb();
      const list = getLocalStoreConstants(db, "categories", storeId, DEFAULT_STORE_CATEGORIES);
      setLocalStoreConstants(
        db,
        "categories",
        storeId,
        list.map((c) => (c === oldName ? n : c)),
      );
      if (db.products) {
        db.products = db.products.map((p) =>
          belongsToStore(p, storeId) && p.category === oldName ? { ...p, category: n } : p,
        );
      }
      writeLocalDb(db);
      await Promise.all([
        clearCached(storeCacheKey(storeId, "categories")),
        clearCached(storeCacheKey(storeId, "constants")),
        clearCached(storeCacheKey(storeId, "products")),
      ]);
      res.json({ name: n });
    }
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// DELETE CATEGORY
router.delete("/:name", authenticateToken, requireDeleteReason, async (req, res) => {
  const storeId = getStoreId(req);
  const name = decodeURIComponent(req.params.name);
  try {
    if (isSupabaseConfigured) {
      const { error } = await supabaseClient
        .from("categories")
        .delete()
        .eq("store_id", storeId)
        .eq("name", name);
      if (error) throw error;

      await Promise.all([
        clearCached(storeCacheKey(storeId, "categories")),
        clearCached(storeCacheKey(storeId, "constants")),
      ]);

      recordDeleteAuditAndAlert(req, {
        storeId,
        entity: "category",
        entityId: name,
        label: `Kategoriya: ${name}`,
      });
      res.json({ success: true });
    } else {
      const db = readLocalDb();
      const list = getLocalStoreConstants(db, "categories", storeId, DEFAULT_STORE_CATEGORIES);
      setLocalStoreConstants(
        db,
        "categories",
        storeId,
        list.filter((c) => c !== name),
      );
      writeLocalDb(db);
      await Promise.all([
        clearCached(storeCacheKey(storeId, "categories")),
        clearCached(storeCacheKey(storeId, "constants")),
      ]);
      recordDeleteAuditAndAlert(req, {
        storeId,
        entity: "category",
        entityId: name,
        label: `Kategoriya: ${name}`,
      });
      res.json({ success: true });
    }
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

export default router;
