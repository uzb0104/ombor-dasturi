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
import { toFeCustomer, toDbCustomer } from "../lib/mappers.js";
import { getStoreId, belongsToStore, withStoreId, storeCacheKey } from "../lib/tenant.js";
import { validate, customerSchema } from "../lib/validators.js";
import { authenticateToken } from "../middleware/auth.js";

const router = express.Router();

router.get("/", authenticateToken, async (req, res) => {
  const storeId = getStoreId(req);
  const cacheKey = storeCacheKey(storeId, "customers");
  try {
    const cached = await getCached(cacheKey);
    if (cached) return res.json(cached);

    if (isSupabaseConfigured) {
      const { data, error } = await supabaseClient
        .from("customers")
        .select("*")
        .eq("store_id", storeId)
        .order("created_at", { ascending: false });
      if (error) throw error;

      const mapped = (data || []).map(toFeCustomer);
      await setCached(cacheKey, mapped);
      res.json(mapped);
    } else {
      const db = readLocalDb();
      const filtered = (db.customers || []).filter((x) => belongsToStore(x, storeId));
      await setCached(cacheKey, filtered);
      res.json(filtered);
    }
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

router.post("/", authenticateToken, validate(customerSchema), async (req, res) => {
  const storeId = getStoreId(req);
  const c = withStoreId(
    {
      ...req.body,
      id: req.body.id || `cust_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
    },
    storeId,
  );
  try {
    if (isSupabaseConfigured) {
      const dbObj = { ...toDbCustomer(c), store_id: storeId };
      const { data, error } = await supabaseClient
        .from("customers")
        .insert([dbObj])
        .select()
        .single();
      if (error) throw error;

      await clearCached(storeCacheKey(storeId, "customers"));
      res.json(toFeCustomer(data));
    } else {
      const db = readLocalDb();
      if (!db.customers) db.customers = [];
      db.customers.unshift(c);
      writeLocalDb(db);
      await clearCached(storeCacheKey(storeId, "customers"));
      res.json(c);
    }
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

router.put("/:id", authenticateToken, validate(customerSchema.partial()), async (req, res) => {
  const { id } = req.params;
  const storeId = getStoreId(req);
  const updates = req.body;
  try {
    if (isSupabaseConfigured) {
      const dbObj = toDbCustomer(updates);
      const { data, error } = await supabaseClient
        .from("customers")
        .update(dbObj)
        .eq("id", id)
        .eq("store_id", storeId)
        .select()
        .single();
      if (error) throw error;

      await clearCached(storeCacheKey(storeId, "customers"));
      res.json(toFeCustomer(data));
    } else {
      const db = readLocalDb();
      db.customers = (db.customers || []).map((x) =>
        x.id === id && belongsToStore(x, storeId) ? { ...x, ...updates, storeId } : x,
      );
      writeLocalDb(db);
      await clearCached(storeCacheKey(storeId, "customers"));
      res.json(db.customers.find((x) => x.id === id && belongsToStore(x, storeId)));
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
        .from("customers")
        .delete()
        .eq("id", id)
        .eq("store_id", storeId);
      if (error) throw error;
      await clearCached(storeCacheKey(storeId, "customers"));
      res.json({ success: true });
    } else {
      const db = readLocalDb();
      db.customers = (db.customers || []).filter(
        (x) => !(x.id === id && belongsToStore(x, storeId)),
      );
      writeLocalDb(db);
      await clearCached(storeCacheKey(storeId, "customers"));
      res.json({ success: true });
    }
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

export default router;
