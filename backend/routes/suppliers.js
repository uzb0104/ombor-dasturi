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
import { toDbSupplier, toFeSupplier } from "../lib/mappers.js";
import { getStoreId, belongsToStore, withStoreId, storeCacheKey } from "../lib/tenant.js";
import { validate, supplierSchema } from "../lib/validators.js";
import { authenticateToken } from "../middleware/auth.js";

const router = express.Router();

router.get("/", authenticateToken, async (req, res) => {
  const storeId = getStoreId(req);
  const cacheKey = storeCacheKey(storeId, "suppliers");
  try {
    const cached = await getCached(cacheKey);
    if (cached) return res.json(cached);

    if (isSupabaseConfigured) {
      const { data, error } = await supabaseClient
        .from("suppliers")
        .select("*")
        .eq("store_id", storeId)
        .order("created_at", { ascending: false });
      if (error) throw error;

      const mapped = (data || []).map(toFeSupplier);
      await setCached(cacheKey, mapped);
      res.json(mapped);
    } else {
      const db = readLocalDb();
      const filtered = (db.suppliers || []).filter((x) => belongsToStore(x, storeId));
      await setCached(cacheKey, filtered);
      res.json(filtered);
    }
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

router.post("/", authenticateToken, validate(supplierSchema), async (req, res) => {
  const storeId = getStoreId(req);
  const s = withStoreId(
    {
      ...req.body,
      id: req.body.id || `sup_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
    },
    storeId,
  );
  try {
    if (isSupabaseConfigured) {
      const { data, error } = await supabaseClient
        .from("suppliers")
        .insert([{ ...toDbSupplier(s), store_id: storeId }])
        .select()
        .single();
      if (error) throw error;

      await clearCached(storeCacheKey(storeId, "suppliers"));
      res.json(toFeSupplier(data));
    } else {
      const db = readLocalDb();
      if (!db.suppliers) db.suppliers = [];
      db.suppliers.unshift(s);
      writeLocalDb(db);
      await clearCached(storeCacheKey(storeId, "suppliers"));
      res.json(s);
    }
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

router.put("/:id", authenticateToken, validate(supplierSchema.partial()), async (req, res) => {
  const { id } = req.params;
  const storeId = getStoreId(req);
  const updates = req.body;
  try {
    if (isSupabaseConfigured) {
      const { data, error } = await supabaseClient
        .from("suppliers")
        .update(toDbSupplier(updates))
        .eq("id", id)
        .eq("store_id", storeId)
        .select()
        .single();
      if (error) throw error;

      await clearCached(storeCacheKey(storeId, "suppliers"));
      res.json(toFeSupplier(data));
    } else {
      const db = readLocalDb();
      db.suppliers = (db.suppliers || []).map((x) =>
        x.id === id && belongsToStore(x, storeId) ? { ...x, ...updates, storeId } : x,
      );
      writeLocalDb(db);
      await clearCached(storeCacheKey(storeId, "suppliers"));
      res.json(db.suppliers.find((x) => x.id === id && belongsToStore(x, storeId)));
    }
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

router.delete("/:id", authenticateToken, async (req, res) => {
  const { id } = req.params;
  const storeId = getStoreId(req);
  try {
    if (isSupabaseConfigured) {
      const { error } = await supabaseClient
        .from("suppliers")
        .delete()
        .eq("id", id)
        .eq("store_id", storeId);
      if (error) throw error;
      await clearCached(storeCacheKey(storeId, "suppliers"));
      res.json({ success: true });
    } else {
      const db = readLocalDb();
      db.suppliers = (db.suppliers || []).filter(
        (x) => !(x.id === id && belongsToStore(x, storeId)),
      );
      writeLocalDb(db);
      await clearCached(storeCacheKey(storeId, "suppliers"));
      res.json({ success: true });
    }
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

export default router;
