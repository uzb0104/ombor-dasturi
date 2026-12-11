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
import { toFeAuditLog, toDbAuditLog } from "../lib/mappers.js";
import {
  getStoreId,
  getStoreById,
  belongsToStore,
  withStoreId,
  storeCacheKey,
} from "../lib/tenant.js";
import { authenticateToken, requireRole } from "../middleware/auth.js";

const router = express.Router();

router.get("/", authenticateToken, requireRole("Admin"), async (req, res) => {
  if (req.user.role === "SuperAdmin" && !req.headers["x-store-id"]) {
    return res.json([]);
  }
  const storeId = getStoreId(req);
  if (req.user.role !== "SuperAdmin") {
    const store = await getStoreById(storeId).catch(() => null);
    if (Array.isArray(store?.allowedModules) && !store.allowedModules.includes("/audit")) {
      return res.status(403).json({ error: "Audit jurnali joriy tarifda yoqilmagan" });
    }
  }
  const cacheKey = storeCacheKey(storeId, "audit_logs");
  try {
    const cached = await getCached(cacheKey);
    if (cached) return res.json(cached);

    if (isSupabaseConfigured) {
      const { data, error } = await supabaseClient
        .from("audit_logs")
        .select("*")
        .eq("store_id", storeId)
        .order("ts", { ascending: false })
        .limit(2000);
      if (error) throw error;

      const mapped = (data || []).map(toFeAuditLog);
      await setCached(cacheKey, mapped);
      res.json(mapped);
    } else {
      const db = readLocalDb();
      const filtered = (db.audit_logs || []).filter((x) => belongsToStore(x, storeId));
      await setCached(cacheKey, filtered);
      res.json(filtered);
    }
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

router.post("/", authenticateToken, async (req, res) => {
  if (req.user.role === "SuperAdmin" && !req.headers["x-store-id"]) {
    return res.status(400).json({ error: "Tekshirish rejimi faol emas" });
  }
  const storeId = getStoreId(req);
  const log = withStoreId(req.body, storeId);
  try {
    if (isSupabaseConfigured) {
      const dbObj = { ...toDbAuditLog(log), store_id: storeId };
      const { data, error } = await supabaseClient
        .from("audit_logs")
        .insert([dbObj])
        .select()
        .single();
      if (error) throw error;

      await clearCached(storeCacheKey(storeId, "audit_logs"));
      res.json(toFeAuditLog(data));
    } else {
      const db = readLocalDb();
      if (!db.audit_logs) db.audit_logs = [];
      db.audit_logs.unshift(log);
      if (db.audit_logs.length > 2000) db.audit_logs = db.audit_logs.slice(0, 2000);
      writeLocalDb(db);
      await clearCached(storeCacheKey(storeId, "audit_logs"));
      res.json(log);
    }
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

router.delete("/", authenticateToken, requireRole("Admin"), async (req, res) => {
  if (req.user.role === "SuperAdmin" && !req.headers["x-store-id"]) {
    return res.status(400).json({ error: "Tekshirish rejimi faol emas" });
  }
  const storeId = getStoreId(req);
  try {
    if (isSupabaseConfigured) {
      await supabaseClient.from("audit_logs").delete().eq("store_id", storeId);
      await clearCached(storeCacheKey(storeId, "audit_logs"));
      res.json({ success: true });
    } else {
      const db = readLocalDb();
      db.audit_logs = (db.audit_logs || []).filter((x) => !belongsToStore(x, storeId));
      writeLocalDb(db);
      await clearCached(storeCacheKey(storeId, "audit_logs"));
      res.json({ success: true });
    }
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

export default router;
