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
import { getStoreId, belongsToStore, withStoreId, storeCacheKey } from "../lib/tenant.js";
import { validate, expenseSchema } from "../lib/validators.js";
import { authenticateToken } from "../middleware/auth.js";

const router = express.Router();

router.get("/", authenticateToken, async (req, res) => {
  const storeId = getStoreId(req);
  const cacheKey = storeCacheKey(storeId, "expenses");
  try {
    const cached = await getCached(cacheKey);
    if (cached) return res.json(cached);

    if (isSupabaseConfigured) {
      const { data, error } = await supabaseClient
        .from("expenses")
        .select("*")
        .eq("store_id", storeId)
        .order("created_at", { ascending: false });
      if (error) throw error;

      await setCached(cacheKey, data);
      res.json(data);
    } else {
      const db = readLocalDb();
      const filtered = (db.expenses || []).filter((x) => belongsToStore(x, storeId));
      await setCached(cacheKey, filtered);
      res.json(filtered);
    }
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

router.post("/", authenticateToken, validate(expenseSchema), async (req, res) => {
  const storeId = getStoreId(req);
  const e = withStoreId(
    {
      ...req.body,
      id: req.body.id || `exp_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
    },
    storeId,
  );
  try {
    if (isSupabaseConfigured) {
      const { storeId: _sid, ...cleanE } = e;
      const { data, error } = await supabaseClient
        .from("expenses")
        .insert([{ ...cleanE, store_id: storeId }])
        .select()
        .single();
      if (error) throw error;
      await clearCached(storeCacheKey(storeId, "expenses"));
      res.json(data);
    } else {
      const db = readLocalDb();
      if (!db.expenses) db.expenses = [];
      db.expenses.unshift(e);
      writeLocalDb(db);
      await clearCached(storeCacheKey(storeId, "expenses"));
      res.json(e);
    }
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

router.put("/:id", authenticateToken, validate(expenseSchema.partial()), async (req, res) => {
  const { id } = req.params;
  const storeId = getStoreId(req);
  const updates = req.body;
  try {
    if (isSupabaseConfigured) {
      const { data, error } = await supabaseClient
        .from("expenses")
        .update(updates)
        .eq("id", id)
        .eq("store_id", storeId)
        .select()
        .single();
      if (error) throw error;
      await clearCached(storeCacheKey(storeId, "expenses"));
      res.json(data);
    } else {
      const db = readLocalDb();
      db.expenses = (db.expenses || []).map((x) =>
        x.id === id && belongsToStore(x, storeId) ? { ...x, ...updates, storeId } : x,
      );
      writeLocalDb(db);
      await clearCached(storeCacheKey(storeId, "expenses"));
      res.json(db.expenses.find((x) => x.id === id && belongsToStore(x, storeId)));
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
        .from("expenses")
        .delete()
        .eq("id", id)
        .eq("store_id", storeId);
      if (error) throw error;
      await clearCached(storeCacheKey(storeId, "expenses"));
      res.json({ success: true });
    } else {
      const db = readLocalDb();
      db.expenses = (db.expenses || []).filter((x) => !(x.id === id && belongsToStore(x, storeId)));
      writeLocalDb(db);
      await clearCached(storeCacheKey(storeId, "expenses"));
      res.json({ success: true });
    }
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

export default router;
