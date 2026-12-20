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
  getLocalStoreConstants,
  getStoreId,
  setLocalStoreConstants,
  storeCacheKey,
} from "../lib/tenant.js";
import { authenticateToken } from "../middleware/auth.js";
import { recordDeleteAuditAndAlert, requireDeleteReason } from "../lib/storeActivity.js";

const router = express.Router();

// GET ALL VEHICLE BRANDS
router.get("/", authenticateToken, async (req, res) => {
  const storeId = getStoreId(req);
  const cacheKey = storeCacheKey(storeId, "vehicle_brands");
  try {
    const cached = await getCached(cacheKey);
    if (cached) return res.json(cached);

    if (isSupabaseConfigured) {
      const { data, error } = await supabaseClient
        .from("vehicle_brands")
        .select("name")
        .eq("store_id", storeId);
      if (!error && Array.isArray(data)) {
        const resData = data
          .map((b) => b.name)
          .sort((a, b) => a.localeCompare(b, "uz", { sensitivity: "base" }));
        await setCached(cacheKey, resData);
        return res.json(resData);
      }
    }
    const db = readLocalDb();
    const list = getLocalStoreConstants(db, "vehicle_brands", storeId, [])
      .slice()
      .sort((a, b) => a.localeCompare(b, "uz", { sensitivity: "base" }));
    await setCached(cacheKey, list);
    res.json(list);
  } catch {
    const db = readLocalDb();
    res.json(
      getLocalStoreConstants(db, "vehicle_brands", storeId, [])
        .slice()
        .sort((a, b) => a.localeCompare(b, "uz", { sensitivity: "base" })),
    );
  }
});

// CREATE VEHICLE BRAND
router.post("/", authenticateToken, async (req, res) => {
  const storeId = getStoreId(req);
  const { name } = req.body;
  if (!name || !name.trim()) return res.status(400).json({ error: "Brend nomi kiritilishi shart" });
  try {
    const n = name.trim();
    if (isSupabaseConfigured) {
      try {
        await supabaseClient
          .from("vehicle_brands")
          .upsert([{ store_id: storeId, name: n }], { onConflict: "store_id,name" });
      } catch (err) {
        console.warn("⚠️ Supabase vehicle_brands upsert:", err.message);
      }
    }
    const db = readLocalDb();
    const list = getLocalStoreConstants(db, "vehicle_brands", storeId, []);
    if (!list.includes(n)) {
      setLocalStoreConstants(db, "vehicle_brands", storeId, [...list, n]);
      writeLocalDb(db);
    }
    await Promise.all([
      clearCached(storeCacheKey(storeId, "vehicle_brands")),
      clearCached(storeCacheKey(storeId, "constants")),
    ]);
    res.json({ name: n });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// UPDATE VEHICLE BRAND
router.put("/:oldName", authenticateToken, async (req, res) => {
  const storeId = getStoreId(req);
  const oldName = decodeURIComponent(req.params.oldName);
  const { name: newName } = req.body;
  if (!newName || !newName.trim())
    return res.status(400).json({ error: "Yangi nom kiritilishi shart" });
  try {
    const n = newName.trim();
    if (isSupabaseConfigured) {
      try {
        await supabaseClient
          .from("vehicle_brands")
          .update({ name: n })
          .eq("store_id", storeId)
          .eq("name", oldName);
        await supabaseClient
          .from("products")
          .update({ vehicle: n })
          .eq("store_id", storeId)
          .eq("vehicle", oldName);
        await supabaseClient
          .from("customers")
          .update({ vehicle: n })
          .eq("store_id", storeId)
          .eq("vehicle", oldName);
      } catch (err) {
        console.warn("⚠️ Supabase vehicle_brands update:", err.message);
      }
    }
    const db = readLocalDb();
    const list = getLocalStoreConstants(db, "vehicle_brands", storeId, []);
    setLocalStoreConstants(
      db,
      "vehicle_brands",
      storeId,
      list.map((b) => (b === oldName ? n : b)),
    );
    if (db.products) {
      db.products = db.products.map((p) =>
        belongsToStore(p, storeId) && p.vehicle === oldName ? { ...p, vehicle: n } : p,
      );
    }
    if (db.customers) {
      db.customers = db.customers.map((c) =>
        belongsToStore(c, storeId) && c.vehicle === oldName ? { ...c, vehicle: n } : c,
      );
    }
    writeLocalDb(db);

    await Promise.all([
      clearCached(storeCacheKey(storeId, "vehicle_brands")),
      clearCached(storeCacheKey(storeId, "constants")),
      clearCached(storeCacheKey(storeId, "products")),
      clearCached(storeCacheKey(storeId, "customers")),
    ]);

    res.json({ name: n });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// DELETE VEHICLE BRAND
router.delete("/:name", authenticateToken, requireDeleteReason, async (req, res) => {
  const storeId = getStoreId(req);
  const name = decodeURIComponent(req.params.name);
  try {
    if (isSupabaseConfigured) {
      try {
        await supabaseClient
          .from("vehicle_brands")
          .delete()
          .eq("store_id", storeId)
          .eq("name", name);
      } catch (err) {
        console.warn("⚠️ Supabase vehicle_brands delete:", err.message);
      }
    }
    const db = readLocalDb();
    const list = getLocalStoreConstants(db, "vehicle_brands", storeId, []);
    setLocalStoreConstants(
      db,
      "vehicle_brands",
      storeId,
      list.filter((b) => b !== name),
    );
    writeLocalDb(db);
    await Promise.all([
      clearCached(storeCacheKey(storeId, "vehicle_brands")),
      clearCached(storeCacheKey(storeId, "constants")),
    ]);

    recordDeleteAuditAndAlert(req, {
      storeId,
      entity: "vehicle_brand",
      entityId: name,
      label: `Avto brend: ${name}`,
    });
    res.json({ success: true });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

export default router;
