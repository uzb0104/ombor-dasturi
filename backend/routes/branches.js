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
  DEFAULT_STORE_BRANCHES,
  getLocalStoreConstants,
  getStoreId,
  setLocalStoreConstants,
  storeCacheKey,
} from "../lib/tenant.js";
import { authenticateToken, requireRole } from "../middleware/auth.js";

const router = express.Router();

// GET ALL BRANCHES
router.get("/", authenticateToken, async (req, res) => {
  const storeId = getStoreId(req);
  const cacheKey = storeCacheKey(storeId, "branches");
  try {
    const cached = await getCached(cacheKey);
    if (cached) return res.json(cached);

    if (isSupabaseConfigured) {
      const { data, error } = await supabaseClient
        .from("branches")
        .select("name")
        .eq("store_id", storeId);
      if (error) throw error;
      const resData = (data || []).map((br) => br.name);
      await setCached(cacheKey, resData);
      res.json(resData);
    } else {
      const db = readLocalDb();
      const list = getLocalStoreConstants(db, "branches", storeId, DEFAULT_STORE_BRANCHES);
      await setCached(cacheKey, list);
      res.json(list);
    }
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// CREATE BRANCH
router.post("/", authenticateToken, requireRole("Admin"), async (req, res) => {
  const storeId = getStoreId(req);
  const { name } = req.body;
  if (!name || !name.trim())
    return res.status(400).json({ error: "Filial nomi kiritilishi shart" });
  try {
    const n = name.trim();
    if (isSupabaseConfigured) {
      const { data, error } = await supabaseClient
        .from("branches")
        .insert([{ store_id: storeId, name: n }])
        .select()
        .single();
      if (error) throw error;

      await Promise.all([
        clearCached(storeCacheKey(storeId, "branches")),
        clearCached(storeCacheKey(storeId, "constants")),
      ]);

      res.json(data);
    } else {
      const db = readLocalDb();
      const list = getLocalStoreConstants(db, "branches", storeId, DEFAULT_STORE_BRANCHES);
      if (list.includes(n)) return res.status(400).json({ error: "Bu filial mavjud" });
      setLocalStoreConstants(db, "branches", storeId, [...list, n]);
      writeLocalDb(db);
      await Promise.all([
        clearCached(storeCacheKey(storeId, "branches")),
        clearCached(storeCacheKey(storeId, "constants")),
      ]);
      res.json({ name: n });
    }
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// UPDATE BRANCH
router.put("/:oldName", authenticateToken, requireRole("Admin"), async (req, res) => {
  const storeId = getStoreId(req);
  const oldName = decodeURIComponent(req.params.oldName);
  const { name: newName } = req.body;
  if (!newName || !newName.trim())
    return res.status(400).json({ error: "Yangi nom kiritilishi shart" });
  try {
    const n = newName.trim();
    if (isSupabaseConfigured) {
      const { data, error } = await supabaseClient
        .from("branches")
        .update({ name: n })
        .eq("store_id", storeId)
        .eq("name", oldName)
        .select()
        .single();
      if (error) throw error;

      await Promise.all([
        clearCached(storeCacheKey(storeId, "branches")),
        clearCached(storeCacheKey(storeId, "constants")),
      ]);

      res.json(data);
    } else {
      const db = readLocalDb();
      const list = getLocalStoreConstants(db, "branches", storeId, DEFAULT_STORE_BRANCHES);
      setLocalStoreConstants(
        db,
        "branches",
        storeId,
        list.map((b) => (b === oldName ? n : b)),
      );
      writeLocalDb(db);
      await Promise.all([
        clearCached(storeCacheKey(storeId, "branches")),
        clearCached(storeCacheKey(storeId, "constants")),
      ]);
      res.json({ name: n });
    }
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// DELETE BRANCH
router.delete("/:name", authenticateToken, requireRole("Admin"), async (req, res) => {
  const storeId = getStoreId(req);
  const name = decodeURIComponent(req.params.name);
  try {
    if (isSupabaseConfigured) {
      const { error } = await supabaseClient
        .from("branches")
        .delete()
        .eq("store_id", storeId)
        .eq("name", name);
      if (error) throw error;

      await Promise.all([
        clearCached(storeCacheKey(storeId, "branches")),
        clearCached(storeCacheKey(storeId, "constants")),
      ]);

      res.json({ success: true });
    } else {
      const db = readLocalDb();
      const list = getLocalStoreConstants(db, "branches", storeId, DEFAULT_STORE_BRANCHES);
      setLocalStoreConstants(
        db,
        "branches",
        storeId,
        list.filter((b) => b !== name),
      );
      writeLocalDb(db);
      await Promise.all([
        clearCached(storeCacheKey(storeId, "branches")),
        clearCached(storeCacheKey(storeId, "constants")),
      ]);
      res.json({ success: true });
    }
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

export default router;
