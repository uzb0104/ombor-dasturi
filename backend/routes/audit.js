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
  getRequestBranch,
  getUserBranch,
  belongsToStore,
  belongsToBranch,
  withStoreId,
  storeCacheKey,
} from "../lib/tenant.js";
import { safeSupabaseInsertWithBranch } from "../lib/branchDb.js";
import { authenticateToken, requireRole } from "../middleware/auth.js";
import { recordDeleteAuditAndAlert, requireDeleteReason } from "../lib/storeActivity.js";

const router = express.Router();

router.get("/", authenticateToken, requireRole("Admin"), async (req, res) => {
  if (req.user.role === "SuperAdmin" && !req.headers["x-store-id"]) {
    return res.json([]);
  }
  const storeId = getStoreId(req);
  const activeBranch = getRequestBranch(req);
  if (req.user.role !== "SuperAdmin") {
    const store = await getStoreById(storeId).catch(() => null);
    if (Array.isArray(store?.allowedModules) && !store.allowedModules.includes("/audit")) {
      return res.status(403).json({ error: "Audit jurnali joriy tarifda yoqilmagan" });
    }
  }
  const cacheKey = storeCacheKey(storeId, "audit_logs");
  try {
    let logs = await getCached(cacheKey);
    if (!logs) {
      if (isSupabaseConfigured) {
        const { data, error } = await supabaseClient
          .from("audit_logs")
          .select("*")
          .eq("store_id", storeId)
          .order("ts", { ascending: false })
          .limit(2000);
        if (error) throw error;

        logs = (data || []).map(toFeAuditLog);
        await setCached(cacheKey, logs);
      } else {
        const db = readLocalDb();
        logs = (db.audit_logs || []).filter((x) => belongsToStore(x, storeId));
        await setCached(cacheKey, logs);
      }
    }
    res.json(
      activeBranch ? logs.filter((x) => !x.branch || belongsToBranch(x, activeBranch)) : logs,
    );
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

router.post("/", authenticateToken, async (req, res) => {
  if (req.user.role === "SuperAdmin" && !req.headers["x-store-id"]) {
    return res.status(400).json({ error: "Tekshirish rejimi faol emas" });
  }
  const storeId = getStoreId(req);
  const branch = getUserBranch(req) || getRequestBranch(req) || null;
  const log = withStoreId({ ...req.body, branch }, storeId);
  try {
    if (isSupabaseConfigured) {
      const dbObj = { ...toDbAuditLog(log), store_id: storeId };
      const data = await safeSupabaseInsertWithBranch("audit_logs", dbObj);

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

router.delete(
  "/",
  authenticateToken,
  requireRole("Admin"),
  requireDeleteReason,
  async (req, res) => {
    if (req.user.role === "SuperAdmin" && !req.headers["x-store-id"]) {
      return res.status(400).json({ error: "Tekshirish rejimi faol emas" });
    }
    if (getUserBranch(req)) {
      return res
        .status(403)
        .json({ error: "Audit jurnalini faqat Bosh do'kon Admini tozalay oladi" });
    }
    const storeId = getStoreId(req);
    try {
      if (isSupabaseConfigured) {
        await supabaseClient.from("audit_logs").delete().eq("store_id", storeId);
        await clearCached(storeCacheKey(storeId, "audit_logs"));
        recordDeleteAuditAndAlert(req, {
          storeId,
          entity: "audit_logs",
          entityId: storeId,
          label: "Audit jurnali tozalandi",
        });
        res.json({ success: true });
      } else {
        const db = readLocalDb();
        db.audit_logs = (db.audit_logs || []).filter((x) => !belongsToStore(x, storeId));
        writeLocalDb(db);
        await clearCached(storeCacheKey(storeId, "audit_logs"));
        recordDeleteAuditAndAlert(req, {
          storeId,
          entity: "audit_logs",
          entityId: storeId,
          label: "Audit jurnali tozalandi",
        });
        res.json({ success: true });
      }
    } catch (error) {
      res.status(500).json({ error: error.message });
    }
  },
);

export default router;
