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
  getLocalStoreConstants,
  getStoreId,
  setLocalStoreConstants,
  storeCacheKey,
} from "../lib/tenant.js";
import { authenticateToken } from "../middleware/auth.js";
import { recordDeleteAuditAndAlert, requireDeleteReason } from "../lib/storeActivity.js";

const router = express.Router();

// GET ALL INCOMING CATEGORIES
router.get("/", authenticateToken, async (req, res) => {
  const storeId = getStoreId(req);
  const cacheKey = storeCacheKey(storeId, "incoming_categories");
  try {
    const cached = await getCached(cacheKey);
    if (cached) return res.json(cached);

    if (isSupabaseConfigured) {
      const { data, error } = await supabaseClient
        .from("incoming_categories")
        .select("name")
        .eq("store_id", storeId)
        .order("name", { ascending: true });
      if (!error && data) {
        const resData = data
          .map((c) => c.name)
          .sort((a, b) => a.localeCompare(b, "uz", { sensitivity: "base" }));
        await setCached(cacheKey, resData);
        return res.json(resData);
      }
    }
    const db = readLocalDb();
    const resData = getLocalStoreConstants(db, "incoming_categories", storeId, [])
      .slice()
      .sort((a, b) => a.localeCompare(b, "uz", { sensitivity: "base" }));
    await setCached(cacheKey, resData);
    res.json(resData);
  } catch {
    const db = readLocalDb();
    res.json(
      getLocalStoreConstants(db, "incoming_categories", storeId, [])
        .slice()
        .sort((a, b) => a.localeCompare(b, "uz", { sensitivity: "base" })),
    );
  }
});

// CREATE INCOMING CATEGORY
router.post("/", authenticateToken, async (req, res) => {
  const storeId = getStoreId(req);
  const { name } = req.body;
  if (!name || !name.trim())
    return res.status(400).json({ error: "Kategoriya nomi kiritilishi shart" });
  try {
    const n = name.trim();
    if (isSupabaseConfigured) {
      try {
        await supabaseClient.from("incoming_categories").insert([{ store_id: storeId, name: n }]);
      } catch (_) {}
    }
    const db = readLocalDb();
    const list = getLocalStoreConstants(db, "incoming_categories", storeId, []);
    if (!list.includes(n)) {
      setLocalStoreConstants(db, "incoming_categories", storeId, [...list, n]);
      writeLocalDb(db);
    }
    await clearCached(storeCacheKey(storeId, "incoming_categories"));
    res.json({ name: n });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// UPDATE INCOMING CATEGORY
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
          .from("incoming_categories")
          .update({ name: n })
          .eq("store_id", storeId)
          .eq("name", oldName);
      } catch (_) {}
    }
    const db = readLocalDb();
    const list = getLocalStoreConstants(db, "incoming_categories", storeId, []);
    setLocalStoreConstants(
      db,
      "incoming_categories",
      storeId,
      list.map((c) => (c === oldName ? n : c)),
    );
    writeLocalDb(db);
    await clearCached(storeCacheKey(storeId, "incoming_categories"));
    res.json({ name: n });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// DELETE INCOMING CATEGORY
router.delete("/:name", authenticateToken, requireDeleteReason, async (req, res) => {
  const storeId = getStoreId(req);
  const name = decodeURIComponent(req.params.name);
  try {
    if (isSupabaseConfigured) {
      try {
        await supabaseClient
          .from("incoming_categories")
          .delete()
          .eq("store_id", storeId)
          .eq("name", name);
      } catch (_) {}
    }
    const db = readLocalDb();
    const list = getLocalStoreConstants(db, "incoming_categories", storeId, []);
    setLocalStoreConstants(
      db,
      "incoming_categories",
      storeId,
      list.filter((c) => c !== name),
    );
    writeLocalDb(db);
    await clearCached(storeCacheKey(storeId, "incoming_categories"));
    recordDeleteAuditAndAlert(req, {
      storeId,
      entity: "incoming_category",
      entityId: name,
      label: `Kirim hududi: ${name}`,
    });
    res.json({ success: true });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

export default router;
